document.addEventListener('DOMContentLoaded', () => {
    const summaryPrintMonthEl = document.getElementById('summary-print-month');
    const btnPrintSummary = document.getElementById('btn-print-summary');
    const btnPrintSchedule = document.getElementById('btn-print-schedule');

    window.preparePrint = (mode) => {
        document.body.classList.remove('print-mode-summary', 'print-mode-schedule', 'print-mode-table');
        document.body.classList.add(`print-mode-${mode}`);
        
        if (mode === 'summary' && window.escalaState && window.escalaState.activeMonth) {
            const parts = window.escalaState.activeMonth.split('-');
            if (summaryPrintMonthEl) {
                summaryPrintMonthEl.innerText = `Referência: ${parts[1]}/${parts[0]}`;
            }
        }
    };

    const injectTablePrintUI = () => {
        if (!document.getElementById('table-print-styles')) {
            const style = document.createElement('style');
            style.id = 'table-print-styles';
            style.innerHTML = `
                @media print {
                    body.print-mode-table main, 
                    body.print-mode-table header, 
                    body.print-mode-table #floating-search-bar { 
                        display: none !important; 
                    }
                    body.print-mode-table #table-print-container { 
                        display: block !important; 
                        width: 100%; 
                    }
                    .print-table-view { 
                        width: 100%; 
                        border-collapse: collapse; 
                        font-family: Arial, sans-serif; 
                        font-size: 11px; 
                    }
                    .print-table-view th, .print-table-view td { 
                        border: 1px solid #000; 
                        padding: 6px; 
                        vertical-align: top; 
                        text-align: center; 
                    }
                    .print-table-view th { 
                        background-color: #e2e8f0 !important; 
                        font-weight: bold; 
                        -webkit-print-color-adjust: exact; 
                        print-color-adjust: exact; 
                        text-transform: uppercase;
                    }
                    .print-table-title { 
                        text-align: center; 
                        font-size: 18px; 
                        font-weight: bold; 
                        margin-bottom: 15px; 
                        text-transform: uppercase; 
                    }
                    @page { size: landscape; margin: 10mm; }
                }
                #table-print-container { display: none; }
            `;
            document.head.appendChild(style);
        }

        if (!document.getElementById('table-print-container')) {
            const container = document.createElement('div');
            container.id = 'table-print-container';
            document.body.appendChild(container);
        }

        if (btnPrintSchedule && !document.getElementById('btn-print-table')) {
            const btnPrintTable = document.createElement('button');
            btnPrintTable.id = 'btn-print-table';
            btnPrintTable.className = "bg-indigo-600 text-white px-3 py-2 rounded-lg hover:bg-indigo-700 font-medium text-sm flex items-center gap-1 ml-1 shadow-sm transition-transform hover:scale-105";
            btnPrintTable.title = "Gera visualização em Tabela para salvar PDF";
            btnPrintTable.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg> Imprimir Tabela`;
            
            btnPrintSchedule.parentNode.insertBefore(btnPrintTable, btnPrintSchedule.nextSibling);

            btnPrintTable.addEventListener('click', () => {
                const schedule = window.escalaState?.schedule || {};
                if (Object.keys(schedule).length === 0) return alert("Gere uma escala primeiro.");
                window.preparePrint('table');
                window.print();
            });
        }
    };

    window.renderTablePrintView = () => {
        const tableContainer = document.getElementById('table-print-container');
        const schedule = window.escalaState?.schedule || {};
        const activeMonth = window.escalaState?.activeMonth || '';

        if (!tableContainer) return;

        if (Object.keys(schedule).length === 0) {
            tableContainer.innerHTML = '';
            return;
        }

        const sortedEvents = Object.keys(schedule).sort((a, b) => window.parseEventDateValue(a) - window.parseEventDateValue(b));
        const allSlotsSet = new Set();
        
        sortedEvents.forEach(evt => {
            Object.keys(schedule[evt]).forEach(slot => allSlotsSet.add(slot));
        });

        const getSlotWeight = (slotName) => {
            const s = slotName.toUpperCase();
            let base = 5000;
            if (s.includes('SÁBADO') || s.includes('SABADO')) base = 1000;
            else if (s.includes('DOMINGO') && !s.includes('JOSÉ') && !s.includes('JOSE') && !s.includes('APARECIDA')) base = 2000;
            else if (s.includes('JOSÉ') || s.includes('JOSE')) base = 3000;
            else if (s.includes('APARECIDA')) base = 4000;

            const match = s.match(/(\d{1,2})[h:](\d{2})?/i);
            let timeVal = 0;
            if (match) {
                timeVal = parseInt(match[1]) * 100 + (match[2] ? parseInt(match[2]) : 0);
            }
            return base + timeVal;
        };

        const sortedSlots = Array.from(allSlotsSet).sort((a, b) => getSlotWeight(a) - getSlotWeight(b));

        let html = `<div class="print-table-title">Escala Cerimoniários, Coroinhas e Mirins - ${activeMonth.split('-').reverse().join('/')}</div>`;
        html += `<table class="print-table-view"><thead><tr>`;
        html += `<th style="width: 120px;">HORÁRIO</th>`;
        
        sortedEvents.forEach(evt => {
            let cleanEvt = evt.replace(/FINAL DE SEMANA/i, 'FDS').trim();
            html += `<th>${cleanEvt}</th>`;
        });
        html += `</tr></thead><tbody>`;

        sortedSlots.forEach(slot => {
            let cleanSlot = slot;
            if (window.getSlotCategory(slot) === 'SAO_JOSE') {
                cleanSlot = `S. José<br>${slot.replace(/Capela São José Operário - /i, '')}`;
            } else if (window.getSlotCategory(slot) === 'APARECIDA') {
                cleanSlot = `N. S. Ap.<br>${slot.replace(/Capela N. S. Aparecida - /i, '')}`;
            } else {
                cleanSlot = slot.replace(/DOMINGO - /i, 'DOM<br>').replace(/SÁBADO - /i, 'SÁB<br>').trim();
            }
            
            html += `<tr>`;
            html += `<td><b style="font-size: 13px;">${cleanSlot}</b></td>`;
            
            sortedEvents.forEach(evt => {
                const people = schedule[evt][slot] || [];
                if (people.length === 0) {
                    html += `<td style="color: #cbd5e1;">-</td>`;
                } else {
                    const sortedPeople = [...people].sort((a, b) => {
                        const r = {'CERIMONIARIO': 1, 'COROINHA': 2, 'MIRIM': 3};
                        return (r[a.role] || 4) - (r[b.role] || 4);
                    });
                    
                    const namesHtml = sortedPeople.map(p => {
                        const nameParts = p.name.split(' ');
                        let shortName = nameParts[0];
                        if (nameParts.length > 1) {
                            const validLastNames = nameParts.slice(1).filter(n => n.length > 2);
                            if (validLastNames.length > 0) shortName += ' ' + validLastNames[0];
                        }
                        if (p.role === 'CERIMONIARIO') return `<span style="font-weight: 800; border-bottom: 1px solid black;">${shortName}</span>`;
                        if (p.role === 'MIRIM') return `<span style="font-style: italic;">${shortName} (M)</span>`;
                        return shortName;
                    }).join('<br><br>');
                    
                    html += `<td>${namesHtml}</td>`;
                }
            });
            html += `</tr>`;
        });

        html += `</tbody></table>`;
        tableContainer.innerHTML = html;
    };

    injectTablePrintUI();

    if (btnPrintSummary) {
        btnPrintSummary.addEventListener('click', () => {
            const summaryData = window.escalaState?.summaryData || [];
            if (summaryData.length === 0) return alert("Gere uma escala primeiro para ver o resumo.");
            window.preparePrint('summary');
            window.print();
        });
    }

    if (btnPrintSchedule) {
        btnPrintSchedule.addEventListener('click', () => {
            const schedule = window.escalaState?.schedule || {};
            if (Object.keys(schedule).length === 0) return alert("Gere uma escala primeiro.");
            window.preparePrint('schedule');
            window.print();
        });
    }
});