//! Nightly smoke test: checks that each URL in `smoke/urls.txt` still
//! resolves to something downloadable, without downloading whole files.
//!
//! Usage: `smith-fetch-smoke <urls.txt> [yt-dlp path]` (yt-dlp defaults to
//! `yt-dlp` on PATH). Writes a Markdown table to stdout (and to
//! `$GITHUB_STEP_SUMMARY` when set). Required (`!`) checks are retried once
//! on transient failure; exits 1 if any required check still fails.

use std::future::Future;
use std::io::Write;
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::time::Duration;

use smith_fetch::http::{self, Ctx, MAX_HTML_BYTES, MAX_MANIFEST_BYTES};
use smith_fetch::{scrape, sniff, ytdlp};

async fn check(kind: &str, url: &str, ytdlp_exe: &PathBuf) -> Result<String, String> {
    let never = AtomicBool::new(false);
    match kind {
        "ytdlp" => {
            let out = tokio::time::timeout(
                Duration::from_secs(120),
                tokio::process::Command::new(ytdlp_exe)
                    .args([
                        "--ignore-config",
                        "-J",
                        "--no-playlist",
                        "--socket-timeout",
                        "20",
                        "--",
                        url,
                    ])
                    .output(),
            )
            .await
            .map_err(|_| "timeout".to_string())?
            .map_err(|e| e.to_string())?;
            let info = ytdlp::parse_probe(&String::from_utf8_lossy(&out.stdout));
            match info {
                Some(i) if out.status.success() => Ok(format!(
                    "{} · {} choices{}",
                    i.extractor,
                    i.formats.len(),
                    if i.is_live { " · live" } else { "" }
                )),
                _ => Err(
                    smith_fetch::util::last_line(&String::from_utf8_lossy(&out.stderr))
                        .chars()
                        .take(160)
                        .collect(),
                ),
            }
        }
        "manifest" => {
            let t = http::fetch_text(url, &Ctx::default(), MAX_MANIFEST_BYTES, &never).await?;
            if sniff::manifest_drm(&t) {
                return Err("DRM (should not be in this list)".into());
            }
            if url.contains(".mpd") {
                let h = sniff::dash_max_height(&t);
                (h > 0)
                    .then(|| format!("DASH · max {h}p"))
                    .ok_or_else(|| "no video representations".into())
            } else {
                scrape::best_hls_variant(&t, url)
                    .map(|v| format!("HLS · best {}p", v.height))
                    .or_else(|| {
                        t.contains("#EXTINF")
                            .then(|| "HLS media playlist".to_string())
                    })
                    .ok_or_else(|| "not a playlist".into())
            }
        }
        "direct" => {
            let c = http::client(&Ctx::default(), Some(30))?;
            let r = c
                .get(url)
                .header("Range", "bytes=0-1023")
                .send()
                .await
                .map_err(|e| e.to_string())?;
            let ct = r
                .headers()
                .get("content-type")
                .and_then(|v| v.to_str().ok())
                .unwrap_or("")
                .to_string();
            (r.status().is_success() && (ct.starts_with("video/") || ct.contains("octet-stream")))
                .then(|| format!("{} {ct}", r.status().as_u16()))
                .ok_or_else(|| format!("{} {ct}", r.status()))
        }
        "scrape" => {
            let html = http::fetch_text(url, &Ctx::default(), MAX_HTML_BYTES, &never).await?;
            let c = scrape::extract_candidates(&html, url);
            c.first()
                .map(|f| format!("{} candidates · first {:?}", c.len(), f.kind))
                .ok_or_else(|| "no candidates".into())
        }
        other => Err(format!("unknown check {other}")),
    }
}

/// Runs a check, retrying once after `retry_delay` when `retry_once` is true.
async fn run_with_retry<F, Fut>(
    retry_once: bool,
    retry_delay: Duration,
    mut f: F,
) -> Result<String, String>
where
    F: FnMut() -> Fut,
    Fut: Future<Output = Result<String, String>>,
{
    match f().await {
        Ok(msg) => Ok(msg),
        Err(first_err) if retry_once => {
            if !retry_delay.is_zero() {
                tokio::time::sleep(retry_delay).await;
            }
            match f().await {
                Ok(msg) => Ok(format!("{msg} (retried)")),
                Err(second_err) => Err(format!("{second_err} (after retry; first: {first_err})")),
            }
        }
        Err(err) => Err(err),
    }
}

#[tokio::main(flavor = "current_thread")]
async fn main() {
    let args: Vec<String> = std::env::args().collect();
    let list = args
        .get(1)
        .cloned()
        .unwrap_or_else(|| "smoke/urls.txt".into());
    let ytdlp_exe = PathBuf::from(args.get(2).cloned().unwrap_or_else(|| "yt-dlp".into()));
    let text = std::fs::read_to_string(&list).expect("read url list");
    let mut report = String::from("| | check | url | result |\n|---|---|---|---|\n");
    let (mut failed_required, mut passed, mut total) = (0, 0, 0);
    for line in text
        .lines()
        .map(str::trim)
        .filter(|l| !l.is_empty() && !l.starts_with('#'))
    {
        let Some((k, url)) = line.split_once(char::is_whitespace) else {
            continue;
        };
        let required = k.starts_with('!');
        let kind = k.trim_start_matches('!');
        let url = url.trim();
        total += 1;
        let r = run_with_retry(required, Duration::from_secs(2), || {
            check(kind, url, &ytdlp_exe)
        })
        .await;
        let (mark, msg) = match &r {
            Ok(m) => {
                passed += 1;
                ("✅", m.clone())
            }
            Err(e) if required => {
                failed_required += 1;
                ("❌", e.clone())
            }
            Err(e) => ("⚠️", e.clone()),
        };
        report.push_str(&format!(
            "| {mark} | {kind}{} | {url} | {} |\n",
            if required { " (required)" } else { "" },
            msg.replace('|', "/")
        ));
    }
    report.push_str(&format!(
        "\n{passed}/{total} passed, {failed_required} required failure(s).\n"
    ));
    print!("{report}");
    if let Ok(p) = std::env::var("GITHUB_STEP_SUMMARY") {
        if let Ok(mut f) = std::fs::OpenOptions::new().append(true).open(p) {
            let _ = writeln!(f, "## smith-fetch smoke\n\n{report}");
        }
    }
    std::process::exit(i32::from(failed_required > 0));
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    #[tokio::test]
    async fn required_check_retries_once_and_recovers() {
        let calls = AtomicUsize::new(0);
        let res = run_with_retry(true, Duration::ZERO, || {
            let n = calls.fetch_add(1, Ordering::SeqCst);
            async move {
                if n == 0 {
                    Err("transient 503".into())
                } else {
                    Ok("200 video/mp4".into())
                }
            }
        })
        .await;
        assert_eq!(calls.load(Ordering::SeqCst), 2);
        assert_eq!(res.unwrap(), "200 video/mp4 (retried)");
    }

    #[tokio::test]
    async fn optional_check_does_not_retry() {
        let calls = AtomicUsize::new(0);
        let res = run_with_retry(false, Duration::ZERO, || {
            calls.fetch_add(1, Ordering::SeqCst);
            async { Err("bot wall".into()) }
        })
        .await;
        assert_eq!(calls.load(Ordering::SeqCst), 1);
        assert_eq!(res.unwrap_err(), "bot wall");
    }
}
