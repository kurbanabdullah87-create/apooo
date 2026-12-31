import glob
import struct
import sys
import xml.etree.ElementTree as ET
import zipfile

bundle = sys.argv[1] if len(sys.argv) > 1 else next(iter(glob.glob("android/app/build/outputs/bundle/release/*.aab")), None)
if not bundle:
    raise SystemExit("Release AAB bulunamadı.")
errors = []
android = "{http://schemas.android.com/apk/res/android}"
manifest = ET.parse("android/app/build/intermediates/merged_manifests/release/processReleaseManifest/AndroidManifest.xml").getroot()
sdk = manifest.find("uses-sdk")
if sdk is None or int(sdk.get(android + "targetSdkVersion", "0")) < 36:
    errors.append("Release target SDK 36 altında.")
app = manifest.find("application")
if app is None or app.get(android + "debuggable") == "true" or app.get(android + "usesCleartextTraffic") != "false":
    errors.append("Release debug veya cleartext ayarı güvenli değil.")
blocked = {"com.android.vending.BILLING", "android.permission.READ_CONTACTS", "android.permission.WRITE_CONTACTS",
           "android.permission.ACCESS_BACKGROUND_LOCATION", "android.permission.READ_SMS", "android.permission.SEND_SMS",
           "android.permission.READ_CALL_LOG", "android.permission.WRITE_CALL_LOG", "android.permission.MANAGE_EXTERNAL_STORAGE"}
permissions = {node.get(android + "name") for node in manifest.findall("uses-permission")}
errors.extend("Gereksiz izin: " + p for p in sorted(permissions & blocked))
with zipfile.ZipFile(bundle) as archive:
    libraries = [name for name in archive.namelist() if name.endswith(".so") and "/lib/" in name]
    abis = {name.split("/lib/", 1)[1].split("/", 1)[0] for name in libraries}
    if libraries and not abis.intersection({"arm64-v8a", "x86_64"}):
        errors.append("64 bit yerel ABI bulunamadı.")
    for name in libraries:
        if not any("/" + abi + "/" in name for abi in ("arm64-v8a", "x86_64")):
            continue
        data = archive.read(name)
        if data[:5] != b"\x7fELF\x02" or data[5] not in (1, 2):
            errors.append("Geçersiz ELF: " + name)
            continue
        endian = "<" if data[5] == 1 else ">"
        phoff = struct.unpack_from(endian + "Q", data, 32)[0]
        size, count = struct.unpack_from(endian + "HH", data, 54)
        for index in range(count):
            offset = phoff + index * size
            kind = struct.unpack_from(endian + "I", data, offset)[0]
            align = struct.unpack_from(endian + "Q", data, offset + 48)[0]
            if kind == 1 and align < 16384:
                errors.append("16 KB hizasız ELF: " + name)
                break
print(f"AAB: {bundle}; yerel kitaplık: {len(libraries)}; ABI: {', '.join(sorted(abis)) or 'Java/Kotlin, yerel ABI yok'}")
if errors:
    print("\n".join(errors))
    raise SystemExit(1)
print("Release manifest ve ELF kontrolleri geçti.")
