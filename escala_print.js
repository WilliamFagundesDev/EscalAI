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
                    body.print-mode-table footer,
                    body.print-mode-table #floating-search-bar { 
                        display: none !important; 
                    }
                    body.print-mode-table {
                        background-color: white !important;
                        height: auto !important;
                        overflow: visible !important;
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
                        border: 1px solid #333; 
                        padding: 6px; 
                        vertical-align: top; 
                        text-align: center; 
                    }
                    .print-table-view th { 
                        font-weight: bold; 
                        text-transform: uppercase;
                    }
                    .print-table-title { 
                        text-align: center; 
                        font-size: 18px; 
                        font-weight: bold; 
                        margin-bottom: 15px; 
                        text-transform: uppercase; 
                        color: #1e293b;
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
                
                // CRÍTICO: Força a renderização do HTML da tabela agora, antes de imprimir
                if (typeof window.renderTablePrintView === 'function') {
                    window.renderTablePrintView();
                }

                window.preparePrint('table');
                
                // Pequeno atraso (150ms) para dar tempo do navegador injetar o HTML antes de abrir a janela de print
                setTimeout(() => {
                    window.print();
                }, 150);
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

        const getSlotTimeWeight = (slotName) => {
            const match = slotName.match(/(\d{1,2})[h:](\d{2})?/i);
            let timeVal = 0;
            if (match) timeVal = parseInt(match[1]) * 100 + (match[2] ? parseInt(match[2]) : 0);
            return timeVal;
        };

        const allSlots = Array.from(allSlotsSet);
        
        // Dividindo tudo entre Sábado, Domingo e Outros, e ordenando por hora
        const sabadoSlots = allSlots.filter(s => s.toUpperCase().includes('SÁBADO') || s.toUpperCase().includes('SABADO')).sort((a,b) => getSlotTimeWeight(a) - getSlotTimeWeight(b));
        const domingoSlots = allSlots.filter(s => s.toUpperCase().includes('DOMINGO')).sort((a,b) => getSlotTimeWeight(a) - getSlotTimeWeight(b));
        const outrosSlots = allSlots.filter(s => !s.toUpperCase().includes('SÁBADO') && !s.toUpperCase().includes('SABADO') && !s.toUpperCase().includes('DOMINGO')).sort((a,b) => getSlotTimeWeight(a) - getSlotTimeWeight(b));

        let html = `<div class="print-table-title">Escala Cerimoniários, Coroinhas e Mirins - ${activeMonth.split('-').reverse().join('/')}</div>`;

        // Temas de cores para cada seção
        const themes = {
            sabado: { titleBg: '#c7d2fe', titleText: '#312e81', thBg: '#e0e7ff', rowAlt: '#f5f7ff' },
            domingo: { titleBg: '#fed7aa', titleText: '#7c2d12', thBg: '#ffedd5', rowAlt: '#fffbf5' },
            outros: { titleBg: '#cbd5e1', titleText: '#0f172a', thBg: '#f1f5f9', rowAlt: '#f8fafc' }
        };

        // Função local para desenhar cada uma das tabelas com cores
        const renderSubTable = (title, slotsList, theme) => {
            if (slotsList.length === 0) return '';
            
            let subHtml = `<div style="margin-top: 20px; font-weight: bold; font-size: 16px; text-transform: uppercase; background: ${theme.titleBg}; color: ${theme.titleText}; padding: 8px; border: 1px solid #333; border-bottom: none; text-align: center; -webkit-print-color-adjust: exact; print-color-adjust: exact;">${title}</div>`;
            subHtml += `<table class="print-table-view" style="page-break-after: auto;"><thead><tr>`;
            subHtml += `<th style="width: 120px; background-color: ${theme.thBg} !important; -webkit-print-color-adjust: exact; print-color-adjust: exact;">HORÁRIO</th>`;
            
            sortedEvents.forEach(evt => {
                let cleanEvt = evt.replace(/FINAL DE SEMANA/i, 'FDS').trim();
                subHtml += `<th style="background-color: ${theme.thBg} !important; -webkit-print-color-adjust: exact; print-color-adjust: exact;">${cleanEvt}</th>`;
            });
            subHtml += `</tr></thead><tbody>`;

            slotsList.forEach((slot, index) => {
                let cleanSlot = slot;
                // Ajustando os nomes caso seja uma das capelas
                if (window.getSlotCategory(slot) === 'SAO_JOSE') {
                    cleanSlot = `S. José<br>${slot.replace(/Capela São José Operário - /i, '').replace(/DOMINGO - /i, '').replace(/SÁBADO - /i, '').trim()}`;
                } else if (window.getSlotCategory(slot) === 'APARECIDA') {
                    cleanSlot = `N. S. Ap.<br>${slot.replace(/Capela N. S. Aparecida - /i, '').replace(/DOMINGO - /i, '').replace(/SÁBADO - /i, '').trim()}`;
                } else {
                    cleanSlot = slot.replace(/DOMINGO - /i, '').replace(/SÁBADO - /i, '').trim();
                }
                
                // Cores alternadas nas linhas (Zebra striping)
                let rowBg = index % 2 === 0 ? '#ffffff' : theme.rowAlt;
                
                subHtml += `<tr style="background-color: ${rowBg} !important; -webkit-print-color-adjust: exact; print-color-adjust: exact;">`;
                subHtml += `<td><b style="font-size: 13px;">${cleanSlot}</b></td>`;
                
                sortedEvents.forEach(evt => {
                    const people = schedule[evt][slot] || [];
                    if (people.length === 0) {
                        subHtml += `<td style="color: #94a3b8;">-</td>`;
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
                            
                            let badge = '';
                            let nameStyle = '';
                            
                            if (p.role === 'CERIMONIARIO') {
                                nameStyle = 'font-weight: 900;';
                                badge = `<span style="display:inline-block; font-size:9px; font-weight:bold; background:#1e293b; color:#fff; padding:1px 4px; border-radius:3px; margin-left:4px; -webkit-print-color-adjust:exact; print-color-adjust:exact;">CER</span>`;
                            } else if (p.role === 'MIRIM') {
                                nameStyle = 'font-style: italic;';
                                badge = `<span style="display:inline-block; font-size:9px; font-weight:bold; background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc; padding:0 3px; border-radius:3px; margin-left:4px; -webkit-print-color-adjust:exact; print-color-adjust:exact;">MIR</span>`;
                            } else {
                                nameStyle = 'font-weight: 500;';
                                badge = `<span style="display:inline-block; font-size:9px; font-weight:bold; background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:0 3px; border-radius:3px; margin-left:4px; -webkit-print-color-adjust:exact; print-color-adjust:exact;">COR</span>`;
                            }
                            
                            return `<div style="margin-bottom: 6px;"><span style="${nameStyle}">${shortName}</span>${badge}</div>`;
                        }).join('');
                        
                        subHtml += `<td>${namesHtml}</td>`;
                    }
                });
                subHtml += `</tr>`;
            });
            subHtml += `</tbody></table>`;
            return subHtml;
        };

        // Renderiza cada bloco separadamente com o seu respetivo tema
        html += renderSubTable('SÁBADO', sabadoSlots, themes.sabado);
        html += renderSubTable('DOMINGO', domingoSlots, themes.domingo);
        html += renderSubTable('OUTROS DIAS', outrosSlots, themes.outros);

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