function creer(balise, texte = '') {
  const element = document.createElement(balise);
  element.textContent = texte;
  document.body.appendChild(element);
  return element;
}

document.body.style.fontFamily = 'system-ui, sans-serif';
document.body.style.textAlign = 'center';

creer('h1', 'Station de température');
const etat = creer('p', 'Connexion…');
const temperature = creer('p', '--.- °C');
temperature.style.fontSize = '4rem';
const detail = creer('p');

async function actualiser() {
  try {
    const reponse = await fetch('/api/mesure');
    const { connecte, port, mesure } = await reponse.json();
    etat.textContent = connecte ? `Arduino connecté (${port})` : 'Arduino non connecté';
    if (mesure) {
      temperature.textContent = `${mesure.temperature.toFixed(2)} °C`;
      const heure = new Date(mesure.heure).toLocaleTimeString('fr-FR');
      detail.textContent = `raw = ${mesure.raw} | V = ${mesure.tension.toFixed(2)} V | ${heure}`;
    } else {
      temperature.textContent = '--.- °C';
      detail.textContent = '';
    }
  } catch {
    etat.textContent = 'Serveur injoignable';
  }
  setTimeout(actualiser, 1000);
}

actualiser();