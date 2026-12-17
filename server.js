const path = require('path');
const express = require('express');
const { SerialPort, ReadlineParser } = require('serialport');

const HTTP_PORT = 3000;
const BAUD = 9600;                          // identique à Serial.begin(9600)
const PORT_SERIE = process.env.PORT_SERIE;  // ex. COM3, sinon détection automatique

let connecte = false;
let nomPort = null;
let mesure = null; // dernière mesure reçue

// "raw=604 | V=2.95 | C=85.04" -> { raw, tension, temperature }
function decoder(ligne) {
  const r = ligne.trim().match(/^raw=(\d+) \| V=([\d.]+) \| C=(-?[\d.]+)$/);
  if (!r) return null; // ligne incomplète : ignorée
  return {
    raw: Number(r[1]),
    tension: Number(r[2]),
    temperature: Number(r[3]),
    heure: new Date().toISOString(),
  };
}

async function trouverPort() {
  if (PORT_SERIE) return PORT_SERIE;
  const ports = await SerialPort.list();
  // identifiants USB : Arduino, puces CH340 et FTDI des clones
  const carte = ports.find((p) =>
    ['2341', '2a03', '1a86', '0403'].includes((p.vendorId || '').toLowerCase())
  );
  return carte ? carte.path : null;
}

function reessayer() {
  connecte = false;
  nomPort = null;
  mesure = null;
  setTimeout(connecter, 3000);
}

async function connecter() {
  let chemin = null;
  try {
    chemin = await trouverPort();
  } catch (e) {
    console.error('Impossible de lister les ports :', e.message);
  }
  if (!chemin) {
    console.log('Aucun Arduino trouvé, nouvel essai dans 3 s');
    return reessayer();
  }

  const port = new SerialPort({ path: chemin, baudRate: BAUD }, (err) => {
    if (err) {
      console.error(`Ouverture de ${chemin} impossible : ${err.message}`);
      return reessayer();
    }
    connecte = true;
    nomPort = chemin;
    console.log(`Arduino connecté sur ${chemin}`);
  });

  port.pipe(new ReadlineParser({ delimiter: '\n' })).on('data', (ligne) => {
    const m = decoder(ligne);
    if (m) {
      mesure = m;
      console.log(ligne.trim());
    }
  });

  port.on('error', (e) => console.error('Erreur série :', e.message));
  port.on('close', () => {
    console.log('Arduino déconnecté');
    reessayer();
  });
}

const app = express();
app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.send('<!DOCTYPE html><html lang="fr"><meta charset="utf-8">' +
    '<title>Station CIEL</title><body><script src="/app.js"></script></body></html>');
});

app.get('/api/mesure', (req, res) => {
  res.json({ connecte, port: nomPort, mesure });
});

app.listen(HTTP_PORT, '127.0.0.1', (err) => {
  if (err) throw err;
  console.log(`Interface : http://localhost:${HTTP_PORT}`);
  connecter();
});