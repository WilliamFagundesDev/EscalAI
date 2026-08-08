const xlsx = require('xlsx');
const fs = require('fs');
const workbook = xlsx.readFile('Observações Escala Coroinhas .xlsx');
const sheet_name_list = workbook.SheetNames;
const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheet_name_list[0]], { header: 1 });
console.log(JSON.stringify(data.slice(0, 10), null, 2));
