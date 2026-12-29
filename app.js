
const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const csv = require('csv-parser');   
const session = require('express-session');
const app = express();
const db = new sqlite3.Database('./database.db');


app.use(session({
    secret: 'aiot-secret-key',
    resave: false,
    saveUninitialized: true
}));

// ================= LOGIN MIDDLEWARE =================
function cekLogin(req, res, next) {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    next();
}

app.set('view engine', 'ejs');
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));
app.use(express.static("public"));
app.get('/login', (req, res) => {
    res.render('login');
});



app.post('/login', (req, res) => {
    const pin = req.body.pin;
    const PIN_BENAR = "1234";

    if (pin === PIN_BENAR) {

        req.session.user = {
            login: true
        };

        res.redirect('/');

    } else {
        res.render('login', { error: true });
    }
});

app.get('/logout', (req, res) => {
    req.session.destroy(() => {
        res.redirect('/login');
    });
});

const upload = multer({ dest: 'uploads/' });

/* ================= DATABASE INIT ================= */
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS barang (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        id_barang INTEGER,
        nama_barang TEXT,
        kategori TEXT,
        jumlah_barang INTEGER,
        ruangan TEXT,
        kondisi TEXT,
        asal_perolehan TEXT,
        tahun_perolehan INTEGER,
        keterangan TEXT,
        link TEXT,
        gambar_barang TEXT
    )`);
});

db.serialize(() => {

    db.run(`CREATE TABLE IF NOT EXISTS kategori (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama_kategori TEXT UNIQUE
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS ruangan (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama_ruangan TEXT UNIQUE
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS kondisi (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nama_kondisi TEXT UNIQUE
    )`);

    // Default kategori
    db.run(`INSERT OR IGNORE INTO kategori (nama_kategori) VALUES
        ('Perabot & Furnitur'),
        ('Perangkat Komputer & Jaringan'),
        ('Perangkat Audio Visual'),
        ('Peralatan Pendukung & Lain-lain'),
        ('Peralatan Prototipe / Penelitian')`);
        

    // Default ruangan
    db.run(`INSERT OR IGNORE INTO ruangan (nama_ruangan) VALUES
        ('Lab AIOT'),
        ('Rumah Bu Hanna')`);

    // Default kondisi
    db.run(`INSERT OR IGNORE INTO kondisi (nama_kondisi) VALUES
        ('Baik'),
        ('Kurang Baik'),
        ('Rusak')`);
});

/* ================= ROUTES ================= */

// Home (Form Input)
app.get('/', cekLogin, (req, res) => {
    db.all("SELECT * FROM kategori", [], (err, kategori) => {
        db.all("SELECT * FROM ruangan", [], (err, ruangan) => {
            db.all("SELECT * FROM kondisi", [], (err, kondisi) => {
                res.render('index', { kategori, ruangan, kondisi });
            });
        });
    });
});

// Insert Data
app.post('/add', upload.single('gambar_barang'), (req, res) => {

    let kategori = req.body.kategori;
    let ruangan = req.body.ruangan;
    let kondisi = req.body.kondisi;

    if (req.body.new_kategori) {
        kategori = req.body.new_kategori;
        db.run("INSERT OR IGNORE INTO kategori (nama_kategori) VALUES (?)", [kategori]);
    }

    if (req.body.new_ruangan) {
        ruangan = req.body.new_ruangan;
        db.run("INSERT OR IGNORE INTO ruangan (nama_ruangan) VALUES (?)", [ruangan]);
    }

    if (req.body.new_kondisi) {
        kondisi = req.body.new_kondisi;
        db.run("INSERT OR IGNORE INTO kondisi (nama_kondisi) VALUES (?)", [kondisi]);
    }

    const gambar = req.file ? req.file.filename : null;

    db.run(`
        INSERT INTO barang 
        (id_barang, nama_barang, kategori, jumlah_barang, ruangan, kondisi, asal_perolehan, tahun_perolehan, keterangan, link, gambar_barang)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [req.body.id_barang, req.body.nama_barang, kategori,
         req.body.jumlah_barang, ruangan, kondisi,
         req.body.asal_perolehan, req.body.tahun_perolehan,
         req.body.keterangan, req.body.link, gambar]
    );

    res.redirect('/list');
});

// List + Search + Filter + Order
app.get('/list', cekLogin, (req, res) => {
    const search = req.query.search || "";
    const kategoriFilter = req.query.kategori || "";

    let query = "SELECT * FROM barang WHERE 1=1";

    if (search) {
        query += ` AND nama_barang LIKE '%${search}%'`;
    }

    if (kategoriFilter) {
        query += ` AND kategori='${kategoriFilter}'`;
    }

    query += `
        ORDER BY
        substr(id_barang, 1, instr(id_barang, '-') - 1),
        CAST(substr(id_barang, instr(id_barang, '-') + 1) AS INTEGER)
    `;

    db.all(query, [], (err, rows) => {
        if (err) {
            console.log(err);
        }

        // ambil semua kategori untuk dropdown
        db.all("SELECT * FROM kategori", [], (err, kategori) => {
            res.render('list', { 
                data: rows,
                kategoriList: kategori,
                selectedKategori: kategoriFilter,
                searchValue: search
            });
        });
    });
});
// Edit Page
app.get('/edit/:id', cekLogin, (req, res) => {
    const id = req.params.id;

    db.get("SELECT * FROM barang WHERE id = ?", [id], (err, row) => {

        db.all("SELECT * FROM kategori", (err, kategori) => {
            db.all("SELECT * FROM ruangan", (err, ruangan) => {
                db.all("SELECT * FROM kondisi", (err, kondisi) => {

                    res.render("edit", {
                        data: row,
                        kategori,
                        ruangan,
                        kondisi
                    });

                });
            });
        });

    });
});
// Update Data
app.post('/update/:id', upload.single('gambar_barang'), (req, res) => {

    const id = req.params.id;
    const data = req.body;

    const gambar = req.file ? req.file.filename : null;

    let sql;
    let params;

    if (gambar) {
        sql = `
            UPDATE barang SET
            id_barang=?,
            nama_barang=?,
            kategori=?,
            jumlah_barang=?,
            ruangan=?,
            kondisi=?,
            asal_perolehan=?,
            tahun_perolehan=?,
            keterangan=?,
            link=?,
            gambar_barang=?
            WHERE id=?
        `;

        params = [
            data.id_barang,
            data.nama_barang,
            data.kategori,
            data.jumlah_barang,
            data.ruangan,
            data.kondisi,
            data.asal_perolehan,
            data.tahun_perolehan,
            data.keterangan,
            data.link,
            gambar,
            id
        ];
    } else {
        sql = `
            UPDATE barang SET
            id_barang=?,
            nama_barang=?,
            kategori=?,
            jumlah_barang=?,
            ruangan=?,
            kondisi=?,
            asal_perolehan=?,
            tahun_perolehan=?,
            keterangan=?,
            link=?
            WHERE id=?
        `;

        params = [
            data.id_barang,
            data.nama_barang,
            data.kategori,
            data.jumlah_barang,
            data.ruangan,
            data.kondisi,
            data.asal_perolehan,
            data.tahun_perolehan,
            data.keterangan,
            data.link,
            id
        ];
    }

    db.run(sql, params, function(err) {
        if (err) {
            console.log("Update error:", err.message);
            return res.send("Gagal update data");
        }
        res.redirect('/list');
    });
});

// Delete
app.get('/delete/:id', (req, res) => {
    db.run("DELETE FROM barang WHERE id=?", [req.params.id]);
    res.redirect('/list');
});

// Export CSV
app.get('/export', (req, res) => {
    const search = req.query.search || "";
    const kategori = req.query.kategori || "";

    let query = "SELECT * FROM barang WHERE 1=1";

    if (search) {
        query += ` AND nama_barang LIKE '%${search}%'`;
    }

    if (kategori) {
        query += ` AND kategori LIKE '%${kategori}%'`;
    }

    db.all(query, [], (err, rows) => {
        if (err) {
            return res.status(500).send("Gagal export data");
        }

        const today = new Date();
        const formattedDate = today.toISOString().split('T')[0];

        let csv = `
SISTEM INVENTARIS LABORATORIUM AIOT
Fakultas Sains dan Matematika
Tanggal Export: ${formattedDate}
Total Data: ${rows.length}
------------------------------------------------------------

`;

        csv += "ID,Nama,Kategori,Jumlah,Ruangan,Asal Perolehan,Kondisi,Tahun,Keterangan\n";

        rows.forEach(item => {
            csv += `${item.id_barang},${item.nama_barang},${item.kategori},${item.jumlah_barang},${item.ruangan},${item.asal_perolehan},${item.kondisi},${item.tahun_perolehan},${item.keterangan || "-"}\n`;
        });

        res.setHeader("Content-Type", "text/csv");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename=Inventaris_Lab_AIOT_${formattedDate}.csv`
        );

        res.send(csv);
    });
});

// Dropdown kategori, ruangan dan kondisi
app.post('/add-kategori', (req, res) => {
    const nama = req.body.nama_kategori;

    db.run(
        "INSERT OR IGNORE INTO kategori (nama_kategori) VALUES (?)",
        [nama],
        function(err) {
            if (err) {
                return res.json({ success: false });
            }
            res.json({ success: true, nama });
        }
    );
});

// TAMBAH RUANGAN
app.post('/add-ruangan', (req, res) => {
    const nama = req.body.nama_ruangan;

    db.run(
        "INSERT OR IGNORE INTO ruangan (nama_ruangan) VALUES (?)",
        [nama],
        function(err) {
            if (err) {
                return res.json({ success: false });
            }
            res.json({ success: true, nama });
        }
    );
});

// TAMBAH KONDISI
app.post('/add-kondisi', (req, res) => {
    const nama = req.body.nama_kondisi;

    db.run(
        "INSERT OR IGNORE INTO kondisi (nama_kondisi) VALUES (?)",
        [nama],
        function(err) {
            if (err) {
                return res.json({ success: false });
            }
            res.json({ success: true, nama });
        }
    );
});

app.post('/import', upload.single('filecsv'), (req, res) => {

    if (!req.file) {
        return res.send("File tidak ditemukan");
    }

    const results = [];
    let insertCount = 0;

    fs.createReadStream(req.file.path)
        .pipe(csv({ separator: ';', headers: false }))
        .on('data', (row) => {

            const data = Object.values(row);

            db.run(`
                INSERT INTO barang
                (id_barang, kategori, nama_barang, gambar_barang,
                 jumlah_barang, ruangan, kondisi,
                 asal_perolehan, tahun_perolehan,
                 keterangan, link)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            `,
            data,
            function(err) {
                if (err) {
                    console.log("Insert error:", err.message);
                } else {
                    insertCount++;
                }
            });

        })
        .on('end', () => {

            // hapus file setelah import
            fs.unlinkSync(req.file.path);

            console.log(`${insertCount} data berhasil diimport`);
            res.redirect('/list');
        })
        .on('error', (err) => {
            console.log("Error baca file:", err);
            res.send("Terjadi kesalahan saat membaca file.");
        });

});

app.get('/import', (req, res) => {
    res.render('import');
});

app.get("/generate-id/:prefix", (req, res) => {
    const prefix = req.params.prefix;

    db.get(
        "SELECT id_barang FROM barang WHERE id_barang LIKE ? ORDER BY id_barang DESC LIMIT 1",
        [`${prefix}-%`],
        (err, row) => {

            let number = 1;

            if (row) {
                let lastNumber = parseInt(row.id_barang.split("-")[1]);
                number = lastNumber + 1;
            }

            let newId = `${prefix}-` + String(number).padStart(3, "0");
            res.json({ id: newId });
        }
    );
});

app.listen(2026, '0.0.0.0', () => {
    console.log('Server running on port 2026');
});
