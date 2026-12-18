fn main() {
    println!("cargo:rerun-if-changed=../../src-tauri/icons/icon.ico");
    #[cfg(windows)]
    {
        println!("cargo:rerun-if-env-changed=RC_PATH");
        let mut resource = winres::WindowsResource::new();
        if std::env::var("CARGO_CFG_TARGET_ENV").as_deref() == Ok("msvc") {
            if let Some(rc) = std::env::var_os("RC_PATH") {
                let rc = std::path::PathBuf::from(rc);
                if let Some(directory) = rc
                    .parent()
                    .filter(|directory| !directory.as_os_str().is_empty())
                {
                    resource.set_toolkit_path(&directory.to_string_lossy());
                }
            }
        }
        resource
            .set_icon("../../src-tauri/icons/icon.ico")
            .set("ProductName", "TurtleClient Setup")
            .set("FileDescription", "TurtleClient Bootstrap Installer")
            .set("CompanyName", "TurtleClient")
            .set("LegalCopyright", "Copyright 2026 TurtleClient contributors")
            .compile()
            .expect("Turtle installer Windows resources");
    }
}
