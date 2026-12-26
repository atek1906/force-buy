# Force Buy, server sendiri

Butuh .NET SDK 8 atau lebih baru.

## Satu WiFi

1. Buka terminal di folder ini, jalankan `dotnet run`.
2. Kalau Windows nanya soal firewall, izinkan untuk jaringan Private.
3. Buka alamat `http://192.168.x.x:5000` yang muncul di terminal dari HP atau PC lain.
4. Semua pilih Main online. Satu orang Buat room, yang lain Gabung.

Ganti port: `dotnet run --urls http://0.0.0.0:8080`

## Beda rumah

- Cepat: jalankan server, lalu `cloudflared tunnel --url http://localhost:5000` dan kirim link yang muncul.
- Permanen: deploy pakai `Dockerfile`. Server membaca variabel `PORT`. Jalankan satu instance saja, karena lobi disimpan di memori.

## Catatan

- Semua orang di alamat yang sama masuk satu lobi. Pakai `?lobby=nama` buat lobi terpisah.
- Match jalan di browser host. Kalau host pindah aplikasi, match berhenti.
- Tidak ada login dan anti-cheat.
- Harga dan damage ada di `wwwroot/data.js`.

## Tanpa server (GitHub Pages)

Folder `docs` berisi versi tanpa server sendiri, jadi cukup hosting statis.

1. Settings, General, Danger Zone: ubah repo jadi Public (Pages gratis butuh repo publik).
2. Settings, Pages: Source "Deploy from a branch", Branch `main`, folder `/docs`, Save.
3. Buka `https://atek1906.github.io/force-buy/`.

Pemain ketemu lewat relay MQTT publik (EMQX dan HiveMQ), jadi beda jaringan, hotspot, dan data seluler bisa. Kalau dua HP bisa nyambung langsung, data match otomatis pindah ke WebRTC. Relay-nya publik dan tanpa jaminan, jadi jangan kirim data pribadi.
