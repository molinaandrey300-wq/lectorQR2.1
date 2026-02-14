const express = require('express');
const { google } = require('googleapis');
const cors = require('cors');
const serverless = require('serverless-http');

const app = express();
app.use(cors());
app.use(express.json());

const SPREADSHEET_ID = '1u8go_4XYqn_b0NmAGMiqmlJ07MoOtsINs5nlWeLPUnQ';
const SHEET_NAME = 'ACCESODEUSUARIOS';

// Lee las credenciales desde variable de entorno (configurada en Vercel)
const credentials = JSON.parse(process.env.GOOGLE_CREDENTIALS || '{}');

async function getAuthClient() {
  const auth = new google.auth.GoogleAuth({
    credentials: credentials,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
  });
  return await auth.getClient();
}

app.post('/buscar-qr', async (req, res) => {
  const { codigo } = req.body;
  if (!codigo) {
    return res.status(400).json({ error: 'Falta el código QR' });
  }

  try {
    const auth = await getAuthClient();
    const sheets = google.sheets({ version: 'v4', auth });

    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: SHEET_NAME,
    });

    const rows = response.data.values;
    if (!rows || rows.length === 0) {
      return res.status(404).json({ error: 'La hoja está vacía' });
    }

    const headers = rows[0];
    const codigoIndex = headers.findIndex(h =>
      h.toString().trim().toUpperCase() === 'CODIGO' ||
      h.toString().trim().toUpperCase() === 'CÓDIGO'
    );

    if (codigoIndex === -1) {
      return res.status(500).json({
        error: 'No se encontró la columna CODIGO',
        headers: headers
      });
    }

    let filaEncontrada = null;
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][codigoIndex] === codigo) {
        filaEncontrada = rows[i];
        break;
      }
    }

    if (!filaEncontrada) {
      return res.status(404).json({ error: 'Código no encontrado', codigo });
    }

    const registro = {};
    headers.forEach((header, idx) => {
      registro[header] = filaEncontrada[idx] || '';
    });

    res.json({ success: true, data: registro });

  } catch (error) {
    console.error('❌ ERROR:', error);
    res.status(500).json({
      error: 'Error al consultar Google Sheets',
      detalle: error.message,
    });
  }
});

// Exportar el handler para Vercel (NO usar app.listen)
module.exports.handler = serverless(app);