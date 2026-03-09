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
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    body.print-mode-table #table-print-container { 
                        display: block !important; 
                        width: 100%; 
                    }
                    .print-table-view { 
                        width: 100%; 
                        border-collapse: collapse; 
                        font-family: 'Segoe UI', Arial, sans-serif; 
                        font-size: 12px; 
                        margin-bottom: 25px;
                        border-radius: 8px;
                        overflow: hidden;
                        box-shadow: 0 0 0 1px #e2e8f0;
                    }
                    .print-table-view tr {
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                    }
                    .print-table-view th, .print-table-view td { 
                        border: 1px solid #cbd5e1; 
                        padding: 10px; 
                        vertical-align: top; 
                        text-align: left;
                        word-break: break-word;
                    }
                    .print-table-view th { 
                        font-weight: 700; 
                        text-transform: uppercase;
                        text-align: center;
                        font-size: 11px;
                        letter-spacing: 0.05em;
                    }
                    .print-table-title { 
                        text-align: center; 
                        font-size: 22px; 
                        font-weight: 800; 
                        margin-bottom: 20px; 
                        text-transform: uppercase; 
                        color: #0f172a;
                        border-bottom: 2px solid #e2e8f0;
                        padding-bottom: 10px;
                    }
                    .person-entry {
                        margin-bottom: 8px;
                        line-height: 1.3;
                        display: flex;
                        flex-direction: column;
                        gap: 3px;
                        padding-bottom: 8px;
                        border-bottom: 1px dashed #e2e8f0;
                    }
                    .person-entry:last-child {
                        border-bottom: none;
                        margin-bottom: 0;
                        padding-bottom: 0;
                    }
                    @page { size: landscape; margin: 15mm; }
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
                if (Object.keys(schedule).length === 0) return alert("Gera uma escala primeiro.");
                
                // CRÍTICO: Força a renderização do HTML da tabela agora, antes de imprimir
                if (typeof window.renderTablePrintView === 'function') {
                    window.renderTablePrintView();
                }

                window.preparePrint('table');
                
                // Pequeno atraso (150ms) para dar tempo do navegador injetar o HTML antes de abrir a janela de impressão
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

        // Temas de cores mais limpos e modernos
        const themes = {
            sabado: { titleBg: '#e0e7ff', titleText: '#3730a3', thBg: '#f5f7ff', rowAlt: '#fafbff' },
            domingo: { titleBg: '#ffedd5', titleText: '#9a3412', thBg: '#fff7ed', rowAlt: '#fffdfa' },
            outros: { titleBg: '#f1f5f9', titleText: '#334155', thBg: '#f8fafc', rowAlt: '#fcfcfd' }
        };

        // Função local para desenhar cada uma das tabelas com cores
        const renderSubTable = (title, slotsList, theme) => {
            if (slotsList.length === 0) return '';
            
            let subHtml = `<div style="margin-top: 25px; margin-bottom: 10px; font-weight: 800; font-size: 15px; text-transform: uppercase; background: ${theme.titleBg}; color: ${theme.titleText}; padding: 10px 15px; border-radius: 6px; text-align: left; -webkit-print-color-adjust: exact; print-color-adjust: exact;">${title}</div>`;
            subHtml += `<table class="print-table-view" style="page-break-inside: auto;"><thead><tr>`;
            subHtml += `<th style="width: 140px; background-color: ${theme.thBg} !important; color: ${theme.titleText}; -webkit-print-color-adjust: exact; print-color-adjust: exact;">HORÁRIO</th>`;
            
            sortedEvents.forEach(evt => {
                let cleanEvt = evt.replace(/FINAL DE SEMANA/i, 'FDS').trim();
                subHtml += `<th style="background-color: ${theme.thBg} !important; color: ${theme.titleText}; -webkit-print-color-adjust: exact; print-color-adjust: exact;">${cleanEvt}</th>`;
            });
            subHtml += `</tr></thead><tbody>`;

            slotsList.forEach((slot, index) => {
                let cleanSlot = slot;
                // Ajustando os nomes caso seja uma das capelas
                if (window.getSlotCategory(slot) === 'SAO_JOSE') {
                    cleanSlot = `S. José<br><span style="font-weight:normal; font-size:11px; color:#64748b;">${slot.replace(/Capela São José Operário - /i, '').replace(/DOMINGO - /i, '').replace(/SÁBADO - /i, '').trim()}</span>`;
                } else if (window.getSlotCategory(slot) === 'APARECIDA') {
                    cleanSlot = `N. S. Ap.<br><span style="font-weight:normal; font-size:11px; color:#64748b;">${slot.replace(/Capela N. S. Aparecida - /i, '').replace(/DOMINGO - /i, '').replace(/SÁBADO - /i, '').trim()}</span>`;
                } else {
                    cleanSlot = slot.replace(/DOMINGO - /i, '').replace(/SÁBADO - /i, '').trim();
                }
                
                // Cores alternadas nas linhas
                let rowBg = index % 2 === 0 ? '#ffffff' : theme.rowAlt;
                
                // Adicionando a regra de page-break-inside diretamente no elemento tr também por segurança cross-browser
                subHtml += `<tr style="background-color: ${rowBg} !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; page-break-inside: avoid; break-inside: avoid;">`;
                subHtml += `<td style="vertical-align: middle; text-align: center;"><b style="font-size: 14px; color: #334155;">${cleanSlot}</b></td>`;
                
                sortedEvents.forEach(evt => {
                    const people = schedule[evt][slot] || [];
                    if (people.length === 0) {
                        subHtml += `<td style="color: #cbd5e1; text-align: center; vertical-align: middle;">-</td>`;
                    } else {
                        const sortedPeople = [...people].sort((a, b) => {
                            const r = {'CERIMONIARIO': 1, 'COROINHA': 2, 'MIRIM': 3};
                            return (r[a.role] || 4) - (r[b.role] || 4);
                        });
                        
                        const namesHtml = sortedPeople.map(p => {
                            // O NOME AGORA É RENDERIZADO POR COMPLETO
                            let fullName = p.name;
                            
                            let badge = '';
                            let nameStyle = '';
                            
                            if (p.role === 'CERIMONIARIO') {
                                nameStyle = 'font-weight: 800; color: #0f172a;';
                                badge = `<span style="display:inline-block; font-size:9px; font-weight:bold; background:#1e293b; color:#fff; padding:2px 5px; border-radius:4px; width: max-content; -webkit-print-color-adjust:exact; print-color-adjust:exact;">CERIMONIÁRIO</span>`;
                            } else if (p.role === 'MIRIM') {
                                nameStyle = 'font-style: italic; font-weight: 700; color: #0369a1;';
                                badge = `<span style="display:inline-block; font-size:9px; font-weight:bold; background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd; padding:1px 4px; border-radius:4px; width: max-content; -webkit-print-color-adjust:exact; print-color-adjust:exact;">MIRIM</span>`;
                            } else {
                                nameStyle = 'font-weight: 600; color: #b91c1c;';
                                badge = `<span style="display:inline-block; font-size:9px; font-weight:bold; background:#fee2e2; color:#b91c1c; border:1px solid #fecaca; padding:1px 4px; border-radius:4px; width: max-content; -webkit-print-color-adjust:exact; print-color-adjust:exact;">COROINHA</span>`;
                            }
                            
                            return `<div class="person-entry"><span style="${nameStyle}">${fullName}</span>${badge}</div>`;
                        }).join('');
                        
                        subHtml += `<td>${namesHtml}</td>`;
                    }
                });
                subHtml += `</tr>`;
            });
            subHtml += `</tbody></table>`;
            return subHtml;
        };

        // Renderiza cada bloco separadamente com o seu respectivo tema
        html += renderSubTable('SÁBADO', sabadoSlots, themes.sabado);
        html += renderSubTable('DOMINGO', domingoSlots, themes.domingo);
        html += renderSubTable('OUTROS DIAS', outrosSlots, themes.outros);

        tableContainer.innerHTML = html;
    };

    injectTablePrintUI();

    if (btnPrintSummary) {
        btnPrintSummary.addEventListener('click', () => {
            const summaryData = window.escalaState?.summaryData || [];
            if (summaryData.length === 0) return alert("Gera uma escala primeiro para ver o resumo.");
            window.preparePrint('summary');
            window.print();
        });
    }

    if (btnPrintSchedule) {
        btnPrintSchedule.addEventListener('click', () => {
            const schedule = window.escalaState?.schedule || {};
            if (Object.keys(schedule).length === 0) return alert("Gera uma escala primeiro.");
            window.preparePrint('schedule');
            window.print();
        });
    }
});