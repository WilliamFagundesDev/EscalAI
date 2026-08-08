document.addEventListener('DOMContentLoaded', () => {
    window.renderHeader('escala');

    // ESTADO GLOBAL (Para que os arquivos de print/search consigam ler os dados)
    window.escalaState = {
        schedule: {},
        activeMonth: '',
        summaryData: []
    };

    let schedule = {};
    let quotas = { 'CERIMONIARIO': 2, 'COROINHA': 5, 'MIRIM': 1 };
    let totalMax = 8; 

    let respostas = [];
    let cadastro = [];
    let overrides = {};
    let siblingsMap = {};
    let roleMap = {}; 
    let activeMonth = '';
    
    let summaryData = [];
    let summarySort = { key: 'name', dir: 'asc' };

    let currentAddContext = { evt: null, slot: null };

    // Elementos DOM
    const container = document.getElementById('schedule-container');
    const configVal = document.getElementById('config-val');
    const monthSelect = document.getElementById('month-select');
    const alertsContainer = document.getElementById('alerts-container');
    const criticalSection = document.getElementById('critical-alerts-section');
    const criticalGrid = document.getElementById('alerts-critical-grid');
    const summarySection = document.getElementById('summary-section');
    const btnToggleSummary = document.getElementById('btn-toggle-summary');
    const summaryContent = document.getElementById('summary-content');
    const summaryTableBody = document.getElementById('summary-table-body');
    const summaryChevron = document.getElementById('summary-chevron');
    const btnCopyMissing = document.getElementById('btn-copy-missing');
    const btnResetAll = document.getElementById('btn-reset-all');
    const addModal = document.getElementById('add-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const addSearchInput = document.getElementById('add-search-input');
    const addResultsList = document.getElementById('add-results-list');
    const modalContextInfo = document.getElementById('modal-context-info');
    const btnInc = document.getElementById('btn-inc');
    const btnDec = document.getElementById('btn-dec');
    const btnGen = document.getElementById('btn-generate');

    configVal.innerText = totalMax;

    const populateMonthSelector = () => {
        const keys = Object.keys(localStorage).filter(k => k.startsWith('coroinhas_respostas_'));
        const months = keys.map(k => k.replace('coroinhas_respostas_', '')).sort().reverse();
        monthSelect.innerHTML = '';
        if (months.length === 0) {
            const opt = document.createElement('option');
            opt.text = "Nenhum arquivo encontrado";
            monthSelect.add(opt);
            monthSelect.disabled = true;
            return;
        }
        months.forEach(m => {
            const opt = document.createElement('option');
            opt.value = m;
            const parts = m.split('-');
            opt.text = `${parts[1]}/${parts[0]}`;
            monthSelect.add(opt);
        });
        const savedActive = localStorage.getItem('coroinhas_active_month');
        if (savedActive && months.includes(savedActive)) monthSelect.value = savedActive;
        else {
            monthSelect.value = months[0];
            localStorage.setItem('coroinhas_active_month', months[0]);
        }
        activeMonth = monthSelect.value;
    };

    const loadData = () => {
        activeMonth = monthSelect.value;
        if (!activeMonth) return;
        localStorage.setItem('coroinhas_active_month', activeMonth);
        window.escalaState.activeMonth = activeMonth;

        const c = localStorage.getItem('coroinhas_cadastro');
        const o = localStorage.getItem('coroinhas_overrides');
        const r = localStorage.getItem(`coroinhas_respostas_${activeMonth}`);
        const savedSchedule = localStorage.getItem(`coroinhas_schedule_${activeMonth}`);
        
        if (c) cadastro = window.deepFixEncoding(JSON.parse(c)); 
        if (o) overrides = JSON.parse(o);
        if (r) respostas = window.deepFixEncoding(JSON.parse(r)); 
        siblingsMap = window.calculateSiblings(cadastro, overrides);
        buildRoleMap();
        
        if (savedSchedule) {
            schedule = JSON.parse(savedSchedule); 
            window.escalaState.schedule = schedule;
            renderSchedule();
            regenerateAlertsOnly(); 
        } else {
            container.innerHTML = `<div class="text-center p-12 bg-white rounded-xl border border-dashed border-slate-300"><p class="text-slate-500 font-medium">Dados carregados para ${activeMonth.split('-').reverse().join('/')}.</p><p class="text-slate-400 text-sm mt-2">Clique em "Gerar Escala" para criar uma nova distribuição.</p></div>`;
            alertsContainer.classList.add('hidden');
            if(summarySection) summarySection.classList.add('hidden');
        }
    };

    const buildRoleMap = () => {
        roleMap = {};
        cadastro.forEach(row => {
            const nomeKey = Object.keys(row).find(k => k.includes('NOME'));
            const funcKey = Object.keys(row).find(k => {
                const upper = k.toUpperCase();
                return upper.includes('FUN') || upper.includes('CARGO') || upper.includes('Ã‡ÃƒO');
            });
            if (nomeKey && row[nomeKey]) {
                const norm = window.normalizeName(row[nomeKey]);
                let role = (funcKey && row[funcKey]) ? row[funcKey].toUpperCase() : 'COROINHA';
                if (role.includes('CERIM')) role = 'CERIMONIARIO';
                else if (role.includes('MIRIM')) role = 'MIRIM';
                else role = 'COROINHA';
                roleMap[norm] = role;
            }
        });
    };

    const prepareAllCandidates = () => {
        if(respostas.length === 0) return [];
        const stampKey = Object.keys(respostas[0]).find(k => k.toUpperCase().includes('CARIMBO') || k.toUpperCase().includes('HORA'));
        const nameKeyRes = Object.keys(respostas[0]).find(k => k.toUpperCase().includes('NOME'));
        const cadastroNorms = Object.keys(roleMap);
        const latestResponsesMap = new Map();
        
        respostas.forEach(row => {
            const rawName = row[nameKeyRes];
            if (!rawName) return;
            let unifiedNorm = window.normalizeName(rawName);
            const match = window.findBestNameMatch(unifiedNorm, cadastroNorms);
            if (match) unifiedNorm = match; 
            const currentStamp = new Date(row[stampKey] || 0).getTime();
            const existing = latestResponsesMap.get(unifiedNorm);
            if (!existing || currentStamp > existing.stamp) {
                latestResponsesMap.set(unifiedNorm, { row, stamp: currentStamp, finalNorm: unifiedNorm });
            }
        });

        const filteredEntries = Array.from(latestResponsesMap.values());
        const ignore = ['CARIMBO', 'FUNÇÃO', 'NOME', 'OBSERVAÇÕES', 'OBS', 'EMAIL', 'E-MAIL', 'TELEFONE', 'FUNÃ'];
        const headers = Object.keys(respostas[0]).filter(k => !ignore.some(i => k.toUpperCase().includes(i)));
        
        let allValid = [];
        headers.forEach(eventCol => {
            let candidates = filteredEntries.map(entry => {
                const row = entry.row;
                const raw = row[eventCol];
                if (!raw || raw.trim() === "") return null;
                if (raw.toUpperCase().includes("NÃO POSSO")) return null;
                const name = row[nameKeyRes];
                if (window.isInvalidName(name)) return null;
                const norm = entry.finalNorm;
                const realRole = roleMap[norm] || 'COROINHA';
                const obsKey = Object.keys(row).find(k => k.includes('OBSERVAÇ') || k.includes('OBS'));
                const validSlots = raw.split(',').map(s => s.trim()).filter(s => s.length < 30 && !s.toUpperCase().includes('NÃO'));
                if (validSlots.length === 0) return null;
                return { name: norm, norm, role: realRole, event: eventCol, obs: row[obsKey] || '', slots: validSlots, siblings: siblingsMap[norm] || [] };
            }).filter(c => c);
            allValid = allValid.concat(candidates);
        });
        return allValid;
    };

    const regenerateAlertsOnly = () => {
        const allCandidates = prepareAllCandidates();
        const assignedTotal = new Set();
        Object.values(schedule).forEach(slots => {
            Object.values(slots).forEach(people => { people.forEach(p => assignedTotal.add(p.norm)); });
        });
        generateAlerts(allCandidates, assignedTotal, schedule);
    };

    const generateAlerts = (allCandidates, assignedSet, currentSchedule) => {
        criticalGrid.innerHTML = '';
        let criticalCount = 0;
        const uniqueCandidates = new Set();
        const candidateMap = {}; 
        const availabilityMap = {}; 
        
        allCandidates.forEach(c => {
            if (!uniqueCandidates.has(c.norm)) { uniqueCandidates.add(c.norm); candidateMap[c.norm] = c; }
            if (!availabilityMap[c.norm]) availabilityMap[c.norm] = [];
            const cleanEvent = c.event.replace(/FUNÃ.*?O/g, '').trim();
            c.slots.forEach(s => {
                const targetId = 'target-' + window.normalizeName(c.event) + '-' + window.normalizeName(s);
                availabilityMap[c.norm].push({ label: `${cleanEvent} - ${s}`, targetId: targetId });
            });
        });

        uniqueCandidates.forEach(normName => {
            if (!assignedSet.has(normName)) {
                criticalCount++;
                const p = candidateMap[normName];
                const availList = availabilityMap[normName] || [];
                const safeId = normName.replace(/[^a-zA-Z0-9]/g, '');
                const alertId = `crit-${safeId}`;
                const buttonsHtml = availList.map(item => `<button onclick="window.scrollToSlot('${item.targetId}')" class="block w-full text-left text-[11px] bg-slate-50 hover:bg-slate-100 text-slate-700 py-2 px-3 rounded border border-slate-200 mb-1 transition-colors flex items-center gap-2 group"><span class="text-blue-500 group-hover:translate-x-1 transition-transform">➤</span> ${item.label}</button>`).join('');
                criticalGrid.innerHTML += `<div class="bg-white border border-red-100 rounded-lg shadow-sm overflow-hidden"><div class="p-3 flex items-start gap-3 cursor-pointer hover:bg-red-50 transition-colors" onclick="window.toggleAlertDetails('${alertId}')"><div class="text-red-500 font-bold mt-0.5">!</div><div class="flex-1"><div class="font-bold text-red-700 text-sm">${p.name}</div><div class="text-xs text-red-600 mt-1 flex items-center gap-1">Disponível, mas sem vaga. <span class="font-bold underline cursor-pointer">Ver horários <span id="icon-${alertId}">▼</span></span></div></div></div><div id="${alertId}" class="hidden bg-slate-50/50 p-2 border-t border-red-100 max-h-60 overflow-y-auto">${buttonsHtml}</div></div>`;
            }
        });

        if (criticalCount > 0) { alertsContainer.classList.remove('hidden'); criticalSection.classList.remove('hidden'); }
        else alertsContainer.classList.add('hidden');
        generateSummary(allCandidates, currentSchedule);
    };

    const generateSummary = (allCandidates, currentSchedule) => {
        const usageCount = {};
        Object.values(currentSchedule).forEach(slots => {
            Object.values(slots).forEach(people => { people.forEach(p => { usageCount[p.norm] = (usageCount[p.norm] || 0) + 1; }); });
        });
        const availCountMap = {};
        allCandidates.forEach(c => { availCountMap[c.norm] = (availCountMap[c.norm] || 0) + 1; });
        const nameKeyRes = Object.keys(respostas[0] || {}).find(k => k.toUpperCase().includes('NOME'));
        const cadastroNorms = Object.keys(roleMap);
        const respondedSet = new Set();
        
        respostas.forEach(row => {
            const rawName = row[nameKeyRes];
            if (!rawName) return;
            let norm = window.normalizeName(rawName);
            const match = window.findBestNameMatch(norm, cadastroNorms);
            if (match) norm = match;
            respondedSet.add(norm);
        });

        summaryData = cadastro.map(person => {
            const nomeKey = Object.keys(person).find(k => k.includes('NOME'));
            const name = window.fixEncoding(person[nomeKey]);
            const norm = window.normalizeName(name);
            const role = roleMap[norm] || 'COROINHA';
            return { norm, name, role, available: availCountMap[norm] || 0, scheduled: usageCount[norm] || 0, responded: respondedSet.has(norm) };
        });

        window.escalaState.summaryData = summaryData;
        renderSummaryTable();
        if(summarySection) summarySection.classList.remove('hidden');
    };

    const renderSummaryTable = () => {
        if (!summaryTableBody) return;
        
        summaryData.sort((a, b) => {
            const valA = a[summarySort.key];
            const valB = b[summarySort.key];
            if (typeof valA === 'string') return summarySort.dir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
            else return summarySort.dir === 'asc' ? valA - valB : valB - valA;
        });
        
        summaryTableBody.innerHTML = '';
        summaryData.forEach((item, index) => {
            const tr = document.createElement('tr');
            tr.className = "hover:bg-slate-50 transition-colors border-b border-slate-50";
            let dotColor = 'bg-slate-300';
            if (item.role === 'CERIMONIARIO') dotColor = 'bg-gray-800';
            else if (item.role === 'MIRIM') dotColor = 'bg-sky-400';
            else if (item.role === 'COROINHA') dotColor = 'bg-red-500';
            let schedClass = "font-bold text-slate-700";
            if (item.scheduled === 0) schedClass = "text-red-400 font-medium";
            else if (item.scheduled > 2) schedClass = "text-blue-600 font-bold";
            let availDisplay = '';
            if (item.available > 0) availDisplay = `<span class="font-mono">${item.available}</span>`;
            else if (item.responded) availDisplay = '<span class="text-slate-600 font-bold text-[10px] uppercase">Não está disponível nenhum dia</span>';
            else availDisplay = '<span class="text-red-500 font-bold text-[10px] uppercase">Não preencheu a planilha</span>';
            tr.innerHTML = `<td class="p-3 text-center text-slate-400 font-mono text-xs border-r border-slate-100 bg-slate-50/50">${index + 1}</td><td class="p-3 font-medium text-slate-700 flex items-center gap-2"><div class="w-2 h-2 rounded-full ${dotColor}" title="${item.role}"></div>${item.name}</td><td class="p-3 text-center text-slate-500">${availDisplay}</td><td class="p-3 text-center ${schedClass} font-mono">${item.scheduled}</td>`;
            summaryTableBody.appendChild(tr);
        });
    };

    // Resumo Eventos
    if (btnToggleSummary) {
        btnToggleSummary.addEventListener('click', () => {
            const isHidden = summaryContent.classList.contains('hidden');
            if (isHidden) { 
                summaryContent.classList.remove('hidden'); 
                if(summaryChevron) summaryChevron.style.transform = 'rotate(180deg)'; 
            } else { 
                summaryContent.classList.add('hidden'); 
                if(summaryChevron) summaryChevron.style.transform = 'rotate(0deg)'; 
            }
        });
    }

    const tableHead = document.querySelector('#summary-content thead');
    if (tableHead) {
        tableHead.addEventListener('click', (e) => {
            const th = e.target.closest('th');
            if (!th || !th.dataset.sort) return;
            const key = th.dataset.sort;
            if (summarySort.key === key) summarySort.dir = summarySort.dir === 'asc' ? 'desc' : 'asc';
            else { summarySort.key = key; summarySort.dir = 'asc'; }
            renderSummaryTable();
        });
    }

    if (btnCopyMissing) {
        btnCopyMissing.addEventListener('click', async (e) => {
            e.stopPropagation();
            if (summaryData.length === 0) return alert("Por favor, gere uma escala primeiro.");

            const missing = summaryData.filter(item => !item.responded);
            if (missing.length === 0) return alert("Ótima notícia: Todos preencheram a planilha do mês!");

            const missingCerimoniarios = missing.filter(item => item.role === 'CERIMONIARIO');
            const missingOutros = missing.filter(item => item.role !== 'CERIMONIARIO');

            let textToCopy = '';

            if (missingOutros.length > 0) {
                textToCopy += `A paz de Cristo e o amor de Maria!\n\n`;
                textToCopy += `*Pedimos, por favor, que os nomes Cerimoniarios e Coroinhas preencham a escala ainda hoje. Estamos finalizando a escala do próximo mês. Contamos com a compreensão de todos*\n\n`;
                textToCopy += missingOutros.map(item => `• ${item.name}`).sort().join('\n');
                textToCopy += `\n\n`;
            }

            if (missingCerimoniarios.length > 0) {
                textToCopy += `A paz de Cristo e o amor de Maria!\n\n`;
                textToCopy += `*Pedimos, por favor, que os nomes Cerimoniarios e Coroinhas preencham a escala ainda hoje. Estamos finalizando a escala do próximo mês. Contamos com a compreensão de todos*\n\n`;
                textToCopy += missingCerimoniarios.map(item => `• ${item.name}`).sort().join('\n');
                textToCopy += `\n\n`;
            }

            textToCopy += `Por favor, preencham o mais rápido possível! 🙏`;

            try {
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(textToCopy);
                } else {
                    const textArea = document.createElement("textarea");
                    textArea.value = textToCopy;
                    textArea.style.position = "fixed";
                    textArea.style.left = "-999999px";
                    document.body.appendChild(textArea);
                    textArea.focus();
                    textArea.select();
                    document.execCommand("copy");
                    textArea.remove();
                }
                
                const originalHtml = btnCopyMissing.innerHTML;
                btnCopyMissing.innerHTML = `<span class="text-emerald-600 flex items-center gap-1 font-bold">✓ Copiado (${missing.length})!</span>`;
                btnCopyMissing.classList.replace('border-slate-300', 'border-emerald-300');
                btnCopyMissing.classList.replace('bg-white', 'bg-emerald-50');
                
                setTimeout(() => {
                    btnCopyMissing.innerHTML = originalHtml;
                    btnCopyMissing.classList.replace('border-emerald-300', 'border-slate-300');
                    btnCopyMissing.classList.replace('bg-emerald-50', 'bg-white');
                }, 2500);
            } catch (err) {
                alert("Erro ao copiar automaticamente. Verifique as permissões.");
            }
        });
    }

    const generate = () => {
        if(respostas.length === 0) return alert("Faltam as respostas! Selecione um mês válido.");
        const ignore = ['CARIMBO', 'FUNÇÃO', 'NOME', 'OBSERVAÇÕES', 'OBS', 'EMAIL', 'E-MAIL', 'TELEFONE', 'FUNÃ'];
        let headers = Object.keys(respostas[0]).filter(k => !ignore.some(i => k.toUpperCase().includes(i)));
        const newSched = {};
        const realtimeUsage = {}; 
        
        let allValidCandidates = prepareAllCandidates();
        allValidCandidates.forEach(c => realtimeUsage[c.norm] = 0);
        headers.sort((a, b) => window.parseEventDateValue(a) - window.parseEventDateValue(b));
        
        headers.forEach(eventCol => {
            newSched[eventCol] = {};
            const assignedInThisEvent = new Set();
            let candidates = allValidCandidates.filter(c => c.event === eventCol);
            candidates.forEach(c => c.slots.forEach(s => { if(!newSched[eventCol][s]) newSched[eventCol][s] = []; }));
            candidates.sort(() => Math.random() - 0.5);
            candidates.sort((a, b) => {
                const usageA = realtimeUsage[a.norm];
                const usageB = realtimeUsage[b.norm];
                if (usageA !== usageB) return usageA - usageB;
                if (a.siblings.length > 0 && b.siblings.length === 0) return -1;
                if (a.siblings.length === 0 && b.siblings.length > 0) return 1;
                const roles = {'CERIMONIARIO': 1, 'COROINHA': 2, 'MIRIM': 3};
                return (roles[a.role] || 4) - (roles[b.role] || 4);
            });
            
            for (const cand of candidates) {
                if(assignedInThisEvent.has(cand.norm)) continue;
                let bestSlot = null;
                let bestScore = -Infinity; 
                for (const slot of cand.slots) {
                    if (!newSched[eventCol][slot]) continue; 
                    const currentList = newSched[eventCol][slot];
                    const isCapela = window.isCapelaSlot(slot);
                    
                    if (cand.role === 'MIRIM' && currentList.filter(p => p.role === 'MIRIM').length >= 1) continue;

                    if (!isCapela) {
                        if (currentList.length >= totalMax) continue;
                        if (cand.role === 'COROINHA' && currentList.filter(p => p.role === 'COROINHA').length >= 5) continue;
                    }
                    let score = 0;
                    const myUsage = realtimeUsage[cand.norm];
                    if (isCapela) score += 100000;
                    score -= (myUsage * 5000); 
                    const countRole = currentList.filter(p => p.role === cand.role).length;
                    if (countRole < (quotas[cand.role] || 3)) score += 500; else score -= 200;
                    if (cand.siblings.length > 0 && currentList.some(p => cand.siblings.includes(p.norm))) score += 40000; 
                    score -= (currentList.length * 10);
                    if (score > bestScore) { bestScore = score; bestSlot = slot; }
                }
                if(bestSlot) { newSched[eventCol][bestSlot].push(cand); assignedInThisEvent.add(cand.norm); realtimeUsage[cand.norm]++; }
            }
        });
        
        schedule = newSched;
        window.escalaState.schedule = schedule;
        
        if (activeMonth) localStorage.setItem(`coroinhas_schedule_${activeMonth}`, JSON.stringify(schedule));
        renderSchedule();
        regenerateAlertsOnly();
    };

    const createCardHtml = (evtName, slotName, people, freqMap, isCapela, targetId, allSlotsInEvt) => {
        const roleColor = (role) => role === 'CERIMONIARIO' ? 'bg-gray-900' : (role === 'MIRIM' ? 'bg-sky-300' : 'bg-red-500');
        let peopleHtml = '';
        people.forEach((p, idx) => {
            let alertSib = false;
            if(p.siblings.length > 0) {
                if(!people.some(o => o !== p && p.siblings.includes(o.norm))) {
                    for (const sName in allSlotsInEvt) {
                        const sib = allSlotsInEvt[sName].find(o => p.siblings.includes(o.norm));
                        if (sib && p.slots.some(avail => sib.slots.includes(avail))) { alertSib = true; break; }
                    }
                }
            }
            peopleHtml += `<div class="relative group border border-slate-200 p-2 rounded-lg flex gap-3 bg-white print:border-slate-400 shadow-sm hover:shadow-md transition-all">
                <div class="tooltip-availability">Disponibilidade: ${p.slots.join(', ') || 'Não informado'}</div>
                <div class="w-1.5 self-stretch rounded-full ${roleColor(p.role)} print:bg-black"></div>
                <div class="flex-1 min-w-0">
                    <div class="searchable-name font-bold text-sm text-slate-800 leading-tight" data-original-name="${p.name}">${p.name}</div>
                    <div class="flex flex-wrap items-center gap-1 mt-1">
                        <span class="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-1.5 rounded">${p.role}</span>
                        <span class="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-1.5 rounded shadow-sm">${freqMap[p.norm] || 0}x</span>
                        ${alertSib ? '<span class="text-[10px] text-amber-700 bg-amber-50 px-1.5 rounded border border-amber-200 font-bold flex items-center gap-1">⚠️ SEPARADO</span>' : ''}
                        ${p.obs ? `<span class="text-[10px] text-blue-600 bg-blue-50 px-1.5 rounded truncate max-w-full border border-blue-100" title="${p.obs}">OBS</span>` : ''}
                    </div>
                </div>
                <button data-evt="${evtName.replace(/"/g, '&quot;')}" data-slot="${slotName.replace(/"/g, '&quot;')}" data-idx="${idx}" class="btn-remove text-red-400 hover:text-red-600 hover:bg-red-50 p-1 rounded opacity-0 group-hover:opacity-100 transition-all absolute top-1 right-1 no-print font-bold">×</button>
            </div>`;
        });
        const emptySlots = isCapela ? 0 : Math.max(0, totalMax - people.length);
        const safeEvtName = evtName.replace(/"/g, '&quot;');
        const safeSlotName = slotName.replace(/"/g, '&quot;');
        
        for(let i=0; i<emptySlots; i++) peopleHtml += `<div data-evt="${safeEvtName}" data-slot="${safeSlotName}" class="btn-add-manual cursor-pointer hover:bg-slate-50 border border-dashed border-slate-300 hover:border-blue-400 hover:text-blue-500 transition-colors rounded-lg p-2 text-center text-xs text-slate-300 select-none no-print flex items-center justify-center group"><span class="group-hover:hidden">VAGA LIVRE</span><span class="hidden group-hover:inline font-bold">+ ADICIONAR</span></div>`;
        
        if (isCapela || people.length >= totalMax) peopleHtml += `<div data-evt="${safeEvtName}" data-slot="${safeSlotName}" class="btn-add-manual cursor-pointer hover:bg-blue-50 border border-dashed border-blue-200 hover:border-blue-400 text-blue-400 transition-colors rounded-lg p-2 text-center text-xs select-none no-print flex items-center justify-center font-bold">+ ADICIONAR</div>`;
        return `<div id="${targetId}" class="p-4 hover:bg-slate-50 transition-colors border-b last:border-0 border-slate-100 transition-all duration-500"><div class="flex justify-between items-center mb-3"><span class="px-3 py-1 bg-blue-100 text-blue-800 text-sm font-bold rounded print:bg-white print:text-black print:p-0 border border-blue-200 print:border-none uppercase tracking-wider">${slotName}</span><div class="text-[10px] font-bold text-slate-400 uppercase tracking-widest no-print">${people.length}${isCapela ? '' : '/' + totalMax} Alocados</div></div><div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">${peopleHtml}</div></div>`;
    };

    const renderSchedule = () => {
        container.innerHTML = '';
        const freqMap = {};
        Object.values(schedule).forEach(slots => Object.values(slots).forEach(people => people.forEach(p => freqMap[p.norm] = (freqMap[p.norm] || 0) + 1)));
        
        let containerHtml = '';
        
        const sortedEvents = Object.entries(schedule).sort((a, b) => window.parseEventDateValue(a[0]) - window.parseEventDateValue(b[0]));
        
        sortedEvents.forEach(([evtName, slots]) => {
            if (Object.keys(slots).length === 0) return;
            const cleanTitle = evtName.replace(/FUNÃ.*?O/g, '').trim(); 
            
            let sabadoHtml = '';
            let domingoHtml = '';
            let outrosHtml = '';
            
            // Função auxiliar para ordernar os slots cronologicamente
            const getSlotWeightLocal = (s) => {
                const match = s.match(/(\d{1,2})[h:](\d{2})?/i);
                let timeVal = 0;
                if (match) timeVal = parseInt(match[1]) * 100 + (match[2] ? parseInt(match[2]) : 0);
                return timeVal;
            };

            const sortedSlotEntries = Object.entries(slots).sort((a, b) => getSlotWeightLocal(a[0]) - getSlotWeightLocal(b[0]));
            
            sortedSlotEntries.forEach(([slotName, people]) => {
                people.sort((a, b) => { const roles = {'CERIMONIARIO': 1, 'COROINHA': 2, 'MIRIM': 3}; return (roles[a.role] || 4) - (roles[b.role] || 4); });
                const isCapela = window.isCapelaSlot(slotName);
                const cardContent = createCardHtml(evtName, slotName, people, freqMap, isCapela, 'target-' + window.normalizeName(evtName) + '-' + window.normalizeName(slotName), slots);
                
                const upperSlot = slotName.toUpperCase();
                if (upperSlot.includes('SÁBADO') || upperSlot.includes('SABADO')) {
                    sabadoHtml += cardContent;
                } else if (upperSlot.includes('DOMINGO')) {
                    domingoHtml += cardContent;
                } else {
                    outrosHtml += cardContent;
                }
            });
            
            let eventContent = '';
            if (sabadoHtml) eventContent += `<div class="mt-4"><h3 class="font-bold text-indigo-800 bg-indigo-100 p-2 rounded-t-lg border-b border-indigo-200 uppercase text-sm tracking-wider shadow-sm flex items-center gap-2"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg> Sábado</h3><div class="border border-indigo-100 border-t-0 rounded-b-lg p-2 bg-white shadow-sm">${sabadoHtml}</div></div>`;
            if (domingoHtml) eventContent += `<div class="mt-4"><h3 class="font-bold text-orange-800 bg-orange-100 p-2 rounded-t-lg border-b border-orange-200 uppercase text-sm tracking-wider shadow-sm flex items-center gap-2"><svg xmlns="http://www.w3.org/2000/svg" class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg> Domingo</h3><div class="border border-orange-100 border-t-0 rounded-b-lg p-2 bg-white shadow-sm">${domingoHtml}</div></div>`;
            if (outrosHtml) eventContent += `<div class="mt-4"><h3 class="font-bold text-slate-800 bg-slate-200 p-2 rounded-t-lg border-b border-slate-300 uppercase text-sm tracking-wider shadow-sm flex items-center gap-2">Outros Dias</h3><div class="border border-slate-200 border-t-0 rounded-b-lg p-2 bg-white shadow-sm">${outrosHtml}</div></div>`;
            
            containerHtml += `
                <div class="bg-slate-50 border border-slate-300 rounded-xl overflow-hidden page-break shadow-md mb-8">
                    <div class="bg-slate-800 text-white p-4 text-center font-bold uppercase text-lg tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black flex items-center justify-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" class="h-6 w-6 opacity-75" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                        ${cleanTitle}
                    </div>
                    <div class="p-4">
                        ${eventContent || '<div class="text-center text-slate-400 italic py-4">Nenhum horário preenchido.</div>'}
                    </div>
                </div>
            `;
        });

        container.innerHTML = containerHtml || '<div class="text-center text-slate-400 italic">Nenhuma missa alocada.</div>';

        // Reativa a busca global se existir
        if (typeof window.performSearch === 'function') {
            window.lastSearchTerm = ''; 
            window.performSearch(0);
        }

        // Atualiza a tabela secreta do print se existir
        if (typeof window.renderTablePrintView === 'function') {
            window.renderTablePrintView();
        }
    };

    const openAddModal = (evt, slot) => {
        currentAddContext = { evt, slot };
        modalContextInfo.innerText = `${evt} - ${slot}`;
        addSearchInput.value = '';
        addResultsList.innerHTML = '<div class="p-8 text-center text-slate-400 text-sm">Digite para pesquisar no cadastro...</div>';
        addModal.classList.remove('hidden');
        addSearchInput.focus();
    };

    addSearchInput.addEventListener('input', (e) => {
        const term = e.target.value.toUpperCase();
        if (term.length < 2) { addResultsList.innerHTML = '<div class="p-8 text-center text-slate-400 text-sm">Digite mais letras...</div>'; return; }
        const results = cadastro.filter(p => { const k = Object.keys(p).find(k => k.includes('NOME')); return p[k] && p[k].toUpperCase().includes(term); }).slice(0, 10); 
        if (results.length === 0) { addResultsList.innerHTML = '<div class="p-8 text-center text-slate-400 text-sm">Ninguém encontrado.</div>'; return; }
        addResultsList.innerHTML = '';
        results.forEach(p => {
            const k = Object.keys(p).find(k => k.includes('NOME'));
            const name = window.fixEncoding(p[k]); const norm = window.normalizeName(name); const role = roleMap[norm] || 'COROINHA';
            const item = document.createElement('div');
            item.className = "p-3 hover:bg-blue-50 cursor-pointer border-b border-slate-100 flex justify-between items-center transition-colors";
            item.innerHTML = `<div><div class="font-bold text-slate-700">${name}</div><div class="text-xs text-slate-500 uppercase">${role}</div></div><button class="text-xs font-bold bg-white border border-slate-300 text-slate-600 px-3 py-1 rounded hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-all">ESCOLHER</button>`;
            item.addEventListener('click', () => {
                const currentList = schedule[currentAddContext.evt][currentAddContext.slot];
                if (currentList.some(p => p.norm === norm)) return alert('Essa pessoa já está neste horário!');
                
                if (role === 'MIRIM' && currentList.filter(p => p.role === 'MIRIM').length >= 1) {
                    return alert('⚠️ Limite Atingido: É permitido no máximo 1 MIRIM por missa!');
                }

                if (!window.isCapelaSlot(currentAddContext.slot)) {
                    if (role === 'COROINHA' && currentList.filter(p => p.role === 'COROINHA').length >= 5) return alert('Limite de 5 coroinhas atingido.');
                    if (currentList.length >= totalMax && !confirm(`Já tem ${totalMax} pessoas. Continuar?`)) return;
                }
                schedule[currentAddContext.evt][currentAddContext.slot].push({ name, norm, role, obs: 'Adicionado Manualmente', slots: [], siblings: siblingsMap[norm] || [] });
                window.escalaState.schedule = schedule;
                if (activeMonth) localStorage.setItem(`coroinhas_schedule_${activeMonth}`, JSON.stringify(schedule));
                renderSchedule(); regenerateAlertsOnly(); addModal.classList.add('hidden');
            });
            addResultsList.appendChild(item);
        });
    });

    btnCloseModal.addEventListener('click', () => addModal.classList.add('hidden'));
    btnInc.onclick = () => { totalMax++; configVal.innerText = totalMax; };
    btnDec.onclick = () => { totalMax = Math.max(1, totalMax - 1); configVal.innerText = totalMax; };
    btnGen.onclick = generate;
    
    btnResetAll.addEventListener('click', () => {
        if (confirm('AVISO CRÍTICO: Tem certeza que deseja APAGAR TUDO? Isso removerá permanentemente toda a base de cadastro, todos os meses de respostas e todas as escalas geradas!')) {
            const keysToDelete = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith('coroinhas_')) {
                    keysToDelete.push(key);
                }
            }
            keysToDelete.forEach(key => localStorage.removeItem(key));
            window.location.href = 'index.html';
        }
    });

    monthSelect.addEventListener('change', loadData);

    container.addEventListener('click', (e) => {
        if(e.target.classList.contains('btn-remove')) {
            const { evt, slot, idx } = e.target.dataset;
            schedule[evt][slot].splice(idx, 1);
            window.escalaState.schedule = schedule;
            localStorage.setItem(`coroinhas_schedule_${activeMonth}`, JSON.stringify(schedule));
            renderSchedule(); 
            regenerateAlertsOnly();
        }
        const btnAdd = e.target.closest('.btn-add-manual');
        if (btnAdd) {
            openAddModal(btnAdd.dataset.evt, btnAdd.dataset.slot);
        }
    });

    populateMonthSelector();
    loadData();
});