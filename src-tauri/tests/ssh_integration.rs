use pylon_lib::{known_hosts, sftp, ssh};

fn env() -> Option<(String, u16, String, std::path::PathBuf)> {
    let v = std::env::var("PYLON_TEST_SSH").ok()?;
    let mut p = v.splitn(4, ':');
    Some((p.next()?.into(), p.next()?.parse().ok()?, p.next()?.into(), p.next()?.into()))
}

fn auth(key: &str, pass: Option<&str>) -> Option<ssh::AuthParams> {
    let (host, port, user, dir) = env()?;
    Some(ssh::AuthParams {
        host,
        port,
        username: user,
        private_key: Some(dir.join(key).to_string_lossy().into_owned()),
        key_passphrase: pass.map(Into::into),
        ..Default::default()
    })
}

#[test]
fn key_auth_variants() {
    let Some(a) = auth("user_ed25519", None) else { return };
    ssh::open_pinned(&a).expect("ed25519 from path");

    let Some(mut a) = auth("user_ed25519_pass", None) else { return };
    let e = ssh::open_pinned(&a).err().expect("needs passphrase").to_string();
    assert!(e.contains("passphrase"), "{e}");
    a.key_passphrase = Some("wrong".into());
    assert!(ssh::open_pinned(&a).is_err());
    a.key_passphrase = Some("secret123".into());
    ssh::open_pinned(&a).expect("encrypted key with passphrase");

    let Some(mut a) = auth("user_rsa_pem", None) else { return };
    let text = std::fs::read_to_string(a.private_key.as_ref().unwrap()).unwrap().replace('\n', "\r\n");
    a.private_key = Some(text);
    ssh::open_pinned(&a).expect("RSA PEM text with CRLF");
}

#[test]
fn pinned_fingerprint_is_enforced() {
    let Some(mut a) = auth("user_ed25519", None) else { return };
    a.expected_fingerprint = Some("SHA256:not-the-real-key".into());
    let e = ssh::open_pinned(&a).err().expect("must refuse").to_string();
    assert!(e.contains("changed"), "{e}");
}

#[test]
fn sftp_operations() {
    let Some(a) = auth("user_ed25519", None) else { return };
    let conn = ssh::open_pinned(&a).unwrap();
    let base = format!("{}/pylon-it-{}", std::env::temp_dir().display(), std::process::id());
    sftp::mkdir_p(&conn, &format!("{base}/a/b")).unwrap();
    sftp::write_file(&conn, &format!("{base}/a/b/f.txt"), b"hello").unwrap();
    assert_eq!(sftp::read_file(&conn, &format!("{base}/a/b/f.txt"), 1024).unwrap(), b"hello");
    assert!(sftp::exists(&conn, &format!("{base}/a")).unwrap());
    assert!(!sftp::exists(&conn, &format!("{base}/nope")).unwrap());
    sftp::write_file(&conn, &format!("{base}/a/g.txt"), b"x").unwrap();
    let e = sftp::rename(&conn, &format!("{base}/a/g.txt"), &format!("{base}/a/b/f.txt")).unwrap_err();
    assert!(e.to_string().contains("already exists"));
    #[cfg(unix)]
    {
        std::os::unix::fs::symlink("/usr", format!("{base}/a/link")).unwrap();
        let list = sftp::list_dir(&conn, &format!("{base}/a")).unwrap();
        let link = list.iter().find(|e| e.name == "link").unwrap();
        assert!(link.is_symlink && link.is_dir);
    }
    sftp::recursive_delete(&conn, &base).unwrap();
    assert!(!std::path::Path::new(&base).exists());
    #[cfg(unix)]
    assert!(std::path::Path::new("/usr/bin").exists());
    let e = sftp::list_dir(&conn, "/definitely/not/here").unwrap_err().to_string();
    assert!(e.contains("no such file"), "{e}");
}

#[test]
fn host_key_preference_picks_the_known_type() {
    let Some((host, port, _, _)) = env() else { return };
    let (_, ec) = ssh::handshake(&host, port, &["ecdsa-sha2-nistp256".to_string()]).unwrap();
    assert_eq!(ec.key_type, "ecdsa-sha2-nistp256");
    let (_, ed) = ssh::handshake(&host, port, &["ssh-ed25519".to_string()]).unwrap();
    assert_eq!(ed.key_type, "ssh-ed25519");
    let line = format!("[{host}]:{port} ssh-ed25519 {}\n", base64_of(&ed.key));
    assert!(matches!(
        known_hosts::check_host_key_in(&line, &host, port, &ec.key),
        known_hosts::HostKeyStatus::OtherType { .. }
    ));
}

fn base64_of(b: &[u8]) -> String {
    const T: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::new();
    for c in b.chunks(3) {
        let n = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32;
        for i in 0..4 {
            if i <= c.len() {
                out.push(T[(n >> (18 - 6 * i) & 63) as usize] as char);
            } else {
                out.push('=');
            }
        }
    }
    out
}

#[test]
fn replacing_a_file_never_leaves_it_missing() {
    let Some(a) = auth("user_ed25519", None) else { return };
    let conn = ssh::open_pinned(&a).unwrap();
    let s = conn.sftp().unwrap();
    let base = std::env::temp_dir().join(format!("pylon-swap-{}", std::process::id()));
    std::fs::create_dir_all(&base).unwrap();
    let dst = base.join("index.html");
    let tmp = base.join(".index.html.x.pylon-part");
    let (dst_s, tmp_s) = (dst.to_string_lossy().into_owned(), tmp.to_string_lossy().into_owned());
    let bak = std::path::PathBuf::from(sftp::backup_path(&dst_s));

    std::fs::write(&dst, b"v1").unwrap();
    std::fs::write(&tmp, b"v2").unwrap();
    sftp::replace_file(&conn, &s, &tmp_s, &dst_s, true).unwrap();
    assert_eq!(std::fs::read(&dst).unwrap(), b"v2");
    assert!(!tmp.exists() && !bak.exists());
    assert!(matches!(conn.posix_rename(&dst_s, &dst_s).unwrap(), ssh::AtomicRename::Done));

    std::fs::write(&tmp, b"v3").unwrap();
    sftp::swap_with_backup(&s, &tmp_s, &dst_s).unwrap();
    assert_eq!(std::fs::read(&dst).unwrap(), b"v3");
    assert!(!tmp.exists() && !bak.exists());

    let e = sftp::swap_with_backup(&s, &tmp_s, &dst_s);
    assert!(e.is_err());
    assert_eq!(std::fs::read(&dst).unwrap(), b"v3");
    assert!(!bak.exists());

    std::fs::rename(&dst, &bak).unwrap();
    assert!(sftp::restore_interrupted_replace(&s, &dst_s));
    assert_eq!(std::fs::read(&dst).unwrap(), b"v3");
    assert!(!bak.exists());
    assert!(!sftp::restore_interrupted_replace(&s, &dst_s));

    let fresh = base.join("new.txt");
    std::fs::write(&tmp, b"fresh").unwrap();
    sftp::replace_file(&conn, &s, &tmp_s, &fresh.to_string_lossy(), false).unwrap();
    assert_eq!(std::fs::read(&fresh).unwrap(), b"fresh");
    let _ = std::fs::remove_dir_all(&base);
}
