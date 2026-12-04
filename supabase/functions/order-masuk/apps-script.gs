/**
 * Pasang di Google Sheet "FORM ORDER SMART MESSENGER HUB CIBUBUR (Jawaban)":
 * Ekstensi → Apps Script → tempel seluruh kode ini → Simpan → jalankan fungsi "pasang" sekali → izinkan.
 * "pasang" juga mengirim semua order yang sudah ada (order yang jadwalnya sudah lewat otomatis berstatus Selesai).
 * Setelah itu, setiap form terkirim, baris jawabannya langsung masuk ke portal (Nota Smart Messenger → Order masuk).
 * TOKEN diisi dengan token rahasia yang diberikan (jangan dibagikan ke orang lain).
 */
var PORTAL_URL = 'https://nktfxyqfszxanedqghah.supabase.co/functions/v1/order-masuk';
var TOKEN = 'ISI_TOKEN_RAHASIA';

function pasang() {
  var ss = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'kirimOrder') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('kirimOrder').forSpreadsheet(ss).onFormSubmit().create();
  kirimSemua();
}

/** Kirim semua baris jawaban yang sudah ada (aman diulang: order yang sama tidak dobel). */
function kirimSemua() {
  var sheet = SpreadsheetApp.getActive().getSheets()[0];
  var data = sheet.getDataRange().getDisplayValues();
  var rows = data.slice(1).filter(function (r) { return r[0]; });
  var res = UrlFetchApp.fetch(PORTAL_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-order-token': TOKEN },
    payload: JSON.stringify({ headers: data[0], rows: rows, backfill: true }),
    muteHttpExceptions: true
  });
  Logger.log(res.getResponseCode() + ' ' + res.getContentText());
}

function kirimOrder(e) {
  var sheet = e && e.range ? e.range.getSheet() : SpreadsheetApp.getActive().getSheets()[0];
  var row = e && e.range ? e.range.getRow() : sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  var headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var values = sheet.getRange(row, 1, 1, lastCol).getDisplayValues()[0];
  UrlFetchApp.fetch(PORTAL_URL, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-order-token': TOKEN },
    payload: JSON.stringify({ headers: headers, values: values }),
    muteHttpExceptions: true
  });
}
