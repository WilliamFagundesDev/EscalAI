document.addEventListener('DOMContentLoaded', () => {
    window.renderHeader('escala');

    let schedule = {};
    let quotas = { 'CERIMONIARIO': 2, 'COROINHA': 5, 'MIRIM': 1 };
    let totalMax = 8; 

    let respostas = [];
    let cadastro = [];
    let overrides = {};
    let siblingsMap = {};
    let roleMap = {}; 
    let activeMonth = '';
    
    // Estado do Resumo
    let summaryData = [];
    let summarySort = { key: 'name', dir: 'asc' };

    // Variáveis para o Modal de Adição
    let currentAddContext = { evt: null, slot: null };

    // Elementos DOM
    const container = document.getElementById('schedule-container');
    const configVal = document.getElementById('config-val');
    const monthSelect = document.getElementById('month-select');
    
    // Alertas DOM
    const alertsContainer = document.getElementById('alerts-container');
    const criticalSection = document.getElementById('critical-alerts-section');
    const criticalGrid = document.getElementById('alerts-critical-grid');

    // Novo Resumo DOM
    const summarySection = document.getElementById('summary-section');
    const btnToggleSummary = document.getElementById('btn-toggle-summary');
    const summaryContent = document.getElementById('summary-content');
    const summaryTableBody = document.getElementById('summary-table-body');
    const summaryChevron = document.getElementById('summary-chevron');
    const summaryPrintMonthEl = document.getElementById('summary-print-month');

    // Elementos da Busca Tipo Ctrl+F
    const searchInput = document.getElementById('page-search-input');
    const searchCounter = document.getElementById('page-search-counter');
    const btnSearchNext = document.getElementById('btn-search-next');
    const btnSearchPrev = document.getElementById('btn-search-prev');
    const btnSearchClose = document.getElementById('btn-search-close');
    const floatingSearchBar = document.getElementById('floating-search-bar');
    
    // Estado da Busca
    let searchMatches = [];
    let currentSearchIndex = -1;
    let lastSearchTerm = '';

    // Botões
    const btnResetAll = document.getElementById('btn-reset-all');
    const btnPrintSummary = document.getElementById('btn-print-summary');
    const btnPrintSchedule = document.getElementById('btn-print-schedule');

    // Modal DOM
    const addModal = document.getElementById('add-modal');
    const btnCloseModal = document.getElementById('btn-close-modal');
    const addSearchInput = document.getElementById('add-search-input');
    const addResultsList = document.getElementById('add-results-list');
    const modalContextInfo = document.getElementById('modal-context-info');

    const btnInc = document.getElementById('btn-inc');
    const btnDec = document.getElementById('btn-dec');
    const btnGen = document.getElementById('btn-generate');

    configVal.innerText = totalMax;

    // --- HELPERS: ORDENAÇÃO E CATEGORIZAÇÃO ---

    const parseEventDateValue = (evtName) => {
        const match = evtName.match(/(\d{2})\/(\d{2})/);
        if (match) {
            const day = parseInt(match[1], 10);
            const month = parseInt(match[2], 10);
            return month * 100 + day; 
        }
        return 9999; 
    };

    const getSlotCategory = (slotName) => {
        if (!slotName) return 'MAIN';
        const s = slotName.toUpperCase();
        if (s.includes('APARECIDA')) return 'APARECIDA';
        if (s.includes('SÃO JOSÉ') || s.includes('SAO JOSE') || s.includes('OPERÁRIO') || s.includes('OPERARIO')) return 'SAO_JOSE';
        if (s.includes('CAPELA')) return 'OUTRAS_CAPELAS';
        return 'MAIN';
    };

    const isCapelaSlot = (slotName) => {
        return getSlotCategory(slotName) !== 'MAIN';
    };

    // --- FUNÇÕES DE BUSCA (CTRL + F) ---
    const clearSearchHighlights = () => {
        const els = document.querySelectorAll('.searchable-name');
        els.forEach(el => {
            if (el.dataset.originalName) {
                el.innerHTML = el.dataset.originalName;
            }
        });
        searchMatches = [];
        currentSearchIndex = -1;
        searchCounter.innerText = '0/0';
    };

    const performSearch = (direction = 0) => {
        const term = searchInput.value.trim().toUpperCase();

        if (!term) {
            clearSearchHighlights();
            lastSearchTerm = '';
            return;
        }

        if (term !== lastSearchTerm) {
            clearSearchHighlights();
            lastSearchTerm = term;
            const els = document.querySelectorAll('.searchable-name');
            searchMatches = [];

            els.forEach(el => {
                const original = el.dataset.originalName || el.innerText;
                el.dataset.originalName = original; 

                const upperOriginal = original.toUpperCase();
                const index = upperOriginal.indexOf(term);

                if (index > -1) {
                    const before = original.substring(0, index);
                    const matchText = original.substring(index, index + term.length);
                    const after = original.substring(index + term.length);

                    el.innerHTML = `${before}<span class="highlight-match">${matchText}</span>${after}`;
                    searchMatches.push(el);
                }
            });
            currentSearchIndex = searchMatches.length > 0 ? 0 : -1;
        } else {
            if (searchMatches.length > 0 && direction !== 0) {
                currentSearchIndex += direction;
                if (currentSearchIndex >= searchMatches.length) currentSearchIndex = 0;
                if (currentSearchIndex < 0) currentSearchIndex = searchMatches.length - 1;
            }
        }

        if (searchMatches.length > 0) {
            searchCounter.innerText = `${currentSearchIndex + 1}/${searchMatches.length}`;

            document.querySelectorAll('.highlight-active').forEach(el => {
                el.className = 'highlight-match';
            });

            const activeMatch = searchMatches[currentSearchIndex];
            const span = activeMatch.querySelector('.highlight-match');
            if (span) {
                span.className = 'highlight-active';
                activeMatch.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        } else {
            searchCounter.innerText = '0/0';
        }
    };

    searchInput.addEventListener('input', () => performSearch(0));
    
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            performSearch(e.shiftKey ? -1 : 1);
        }
    });

    btnSearchNext.addEventListener('click', () => performSearch(1));
    btnSearchPrev.addEventListener('click', () => performSearch(-1));
    
    btnSearchClose.addEventListener('click', () => {
        searchInput.value = '';
        clearSearchHighlights();
    });

    window.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
            e.preventDefault();
            floatingSearchBar.classList.remove('hidden');
            searchInput.focus();
            searchInput.select();
        }
        if (e.key === 'Escape') {
            searchInput.blur();
        }
    });

    // --- FUNÇÕES DE IMPRESSÃO ---

    const preparePrint = (mode) => {
        document.body.classList.remove('print-mode-summary', 'print-mode-schedule');
        document.body.classList.add(`print-mode-${mode}`);
        
        if (mode === 'summary' && activeMonth) {
            const parts = activeMonth.split('-');
            summaryPrintMonthEl.innerText = `Referência: ${parts[1]}/${parts[0]}`;
        }
    };

    btnPrintSummary.addEventListener('click', () => {
        if (summaryData.length === 0) return alert("Gere uma escala primeiro para ver o resumo.");
        preparePrint('summary');
        window.print();
    });

    btnPrintSchedule.addEventListener('click', () => {
        if (Object.keys(schedule).length === 0) return alert("Gere uma escala primeiro.");
        preparePrint('schedule');
        window.print();
    });

    // --- FUNÇÃO DE SCROLL ---
    window.scrollToSlot = (targetId) => {
        const el = document.getElementById(targetId);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('ring-4', 'ring-yellow-300', 'bg-yellow-50');
            setTimeout(() => {
                el.classList.remove('ring-4', 'ring-yellow-300', 'bg-yellow-50');
            }, 2500);
        } else {
            alert('Este horário não foi encontrado na escala gerada.');
        }
    };

    // --- FUNÇÃO TOGGLE ALERTA ---
    window.toggleAlertDetails = (id) => {
        const el = document.getElementById(id);
        const icon = document.getElementById('icon-' + id);
        if(el) {
            const isHidden = el.classList.contains('hidden');
            if (isHidden) {
                el.classList.remove('hidden');
                if(icon) icon.innerText = '▲';
            } else {
                el.classList.add('hidden');
                if(icon) icon.innerText = '▼';
            }
        }
    };

    // --- FUNÇÃO DE MATCH DE NOMES ---
    const findBestNameMatch = (responseName, cadastroNames) => {
        if (!responseName) return null;
        const normResponse = window.normalizeName(responseName);
        if (cadastroNames.includes(normResponse)) return normResponse;
        const targetParts = normResponse.split(' ').filter(p => p.length > 2);
        if (targetParts.length === 0) return null;
        let bestMatch = null;
        let maxScore = 0;
        cadastroNames.forEach(cadName => {
            const cadParts = cadName.split(' ').filter(p => p.length > 2);
            let matches = 0;
            targetParts.forEach(tp => { if (cadParts.includes(tp)) matches++; });
            const score = matches / Math.max(targetParts.length, cadParts.length);
            const containsFull = normResponse.includes(cadName) || cadName.includes(normResponse);
            const finalScore = containsFull ? Math.max(score, 0.8) : score;
            if (finalScore > 0.6 && finalScore > maxScore) {
                maxScore = finalScore;
                bestMatch = cadName;
            }
        });
        return bestMatch;
    };

    const deepFixEncoding = (data) => {
        if (Array.isArray(data)) return data.map(item => deepFixEncoding(item));
        else if (typeof data === 'object' && data !== null) {
            const newObj = {};
            Object.keys(data).forEach(key => {
                const fixedKey = window.fixEncoding(key);
                newObj[fixedKey] = deepFixEncoding(data[key]);
            });
            return newObj;
        } else if (typeof data === 'string') return window.fixEncoding(data);
        return data;
    };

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
        const c = localStorage.getItem('coroinhas_cadastro');
        const o = localStorage.getItem('coroinhas_overrides');
        const r = localStorage.getItem(`coroinhas_respostas_${activeMonth}`);
        const savedSchedule = localStorage.getItem(`coroinhas_schedule_${activeMonth}`);
        if (c) cadastro = deepFixEncoding(JSON.parse(c)); 
        if (o) overrides = JSON.parse(o);
        if (r) respostas = deepFixEncoding(JSON.parse(r)); 
        siblingsMap = window.calculateSiblings(cadastro, overrides);
        buildRoleMap();
        if (savedSchedule) {
            schedule = JSON.parse(savedSchedule); 
            renderSchedule();
            regenerateAlertsOnly(); 
        } else {
            container.innerHTML = `<div class="text-center p-12 bg-white rounded-xl border border-dashed border-slate-300"><p class="text-slate-500 font-medium">Dados carregados para ${activeMonth.split('-').reverse().join('/')}.</p><p class="text-slate-400 text-sm mt-2">Clique em "Gerar Escala" para criar uma nova distribuição.</p></div>`;
            alertsContainer.classList.add('hidden');
            summarySection.classList.add('hidden');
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
            const match = findBestNameMatch(unifiedNorm, cadastroNorms);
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
            const match = findBestNameMatch(norm, cadastroNorms);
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
        renderSummaryTable();
        summarySection.classList.remove('hidden');
    };

    const renderSummaryTable = () => {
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

    btnToggleSummary.addEventListener('click', () => {
        const isHidden = summaryContent.classList.contains('hidden');
        if (isHidden) { summaryContent.classList.remove('hidden'); summaryChevron.style.transform = 'rotate(180deg)'; }
        else { summaryContent.classList.add('hidden'); summaryChevron.style.transform = 'rotate(0deg)'; }
    });

    document.querySelector('#summary-content thead').addEventListener('click', (e) => {
        const th = e.target.closest('th');
        if (!th || !th.dataset.sort) return;
        const key = th.dataset.sort;
        if (summarySort.key === key) summarySort.dir = summarySort.dir === 'asc' ? 'desc' : 'asc';
        else { summarySort.key = key; summarySort.dir = 'asc'; }
        renderSummaryTable();
    });

    const generate = () => {
        if(respostas.length === 0) return alert("Faltam as respostas! Selecione um mês válido.");
        const ignore = ['CARIMBO', 'FUNÇÃO', 'NOME', 'OBSERVAÇÕES', 'OBS', 'EMAIL', 'E-MAIL', 'TELEFONE', 'FUNÃ'];
        let headers = Object.keys(respostas[0]).filter(k => !ignore.some(i => k.toUpperCase().includes(i)));
        const newSched = {};
        const realtimeUsage = {}; 
        let allValidCandidates = prepareAllCandidates();
        allValidCandidates.forEach(c => realtimeUsage[c.norm] = 0);
        headers.sort((a, b) => parseEventDateValue(a) - parseEventDateValue(b));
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
                    const isCapela = isCapelaSlot(slot);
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
        let mainHtml = ''; let saoJoseHtml = ''; let aparecidaHtml = ''; let otherCapelasHtml = '';
        let hasSaoJose = false; let hasAparecida = false; let hasOtherCapelas = false;
        const sortedEvents = Object.entries(schedule).sort((a, b) => parseEventDateValue(a[0]) - parseEventDateValue(b[0]));
        sortedEvents.forEach(([evtName, slots]) => {
            if (Object.keys(slots).length === 0) return;
            const cleanTitle = evtName.replace(/FUNÃ.*?O/g, '').trim(); 
            let evtMain = ''; let evtSaoJose = ''; let evtAparecida = ''; let evtOther = '';
            Object.entries(slots).sort().forEach(([slotName, people]) => {
                people.sort((a, b) => { const roles = {'CERIMONIARIO': 1, 'COROINHA': 2, 'MIRIM': 3}; return (roles[a.role] || 4) - (roles[b.role] || 4); });
                const cardContent = createCardHtml(evtName, slotName, people, freqMap, isCapelaSlot(slotName), 'target-' + window.normalizeName(evtName) + '-' + window.normalizeName(slotName), slots);
                const cat = getSlotCategory(slotName);
                if (cat === 'SAO_JOSE') { evtSaoJose += cardContent; hasSaoJose = true; }
                else if (cat === 'APARECIDA') { evtAparecida += cardContent; hasAparecida = true; }
                else if (cat === 'OUTRAS_CAPELAS') { evtOther += cardContent; hasOtherCapelas = true; }
                else evtMain += cardContent;
            });
            if (evtMain) mainHtml += `<div class="bg-white border border-slate-300 rounded-lg overflow-hidden page-break shadow-sm mb-6"><div class="bg-slate-800 text-white p-3 text-center font-bold uppercase text-sm tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black">${cleanTitle}</div><div>${evtMain}</div></div>`;
            if (evtSaoJose) saoJoseHtml += `<div class="bg-white border border-blue-300 rounded-lg overflow-hidden page-break shadow-sm mb-6"><div class="bg-blue-700 text-white p-3 text-center font-bold uppercase text-sm tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black">${cleanTitle}</div><div>${evtSaoJose}</div></div>`;
            if (evtAparecida) aparecidaHtml += `<div class="bg-white border border-emerald-300 rounded-lg overflow-hidden page-break shadow-sm mb-6"><div class="bg-emerald-700 text-white p-3 text-center font-bold uppercase text-sm tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black">${cleanTitle}</div><div>${evtAparecida}</div></div>`;
            if (evtOther) otherCapelasHtml += `<div class="bg-white border border-gray-300 rounded-lg overflow-hidden page-break shadow-sm mb-6"><div class="bg-gray-600 text-white p-3 text-center font-bold uppercase text-sm tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black">${cleanTitle}</div><div>${evtOther}</div></div>`;
        });
        container.innerHTML = `<div class="mb-12"><h2 class="text-xl font-bold text-slate-700 mb-4 border-b pb-2 flex items-center gap-2"><span class="bg-slate-700 w-2 h-6 rounded"></span>Escala Paroquial (Missas)</h2>${mainHtml || '<div class="text-center text-slate-400 italic">Nenhuma missa comum alocada.</div>'}</div>`;
        if (hasSaoJose) container.innerHTML += `<div class="mt-12 page-break-before"><h2 class="text-xl font-bold text-blue-700 mb-4 border-b border-blue-200 pb-2 flex items-center gap-2"><span class="bg-blue-600 w-2 h-6 rounded"></span>Capela São José Operário</h2>${saoJoseHtml}</div>`;
        if (hasAparecida) container.innerHTML += `<div class="mt-12 page-break-before"><h2 class="text-xl font-bold text-emerald-700 mb-4 border-b border-emerald-200 pb-2 flex items-center gap-2"><span class="bg-emerald-600 w-2 h-6 rounded"></span>Capela N. S. Aparecida</h2>${aparecidaHtml}</div>`;
        if (hasOtherCapelas) container.innerHTML += `<div class="mt-12 page-break-before"><h2 class="text-xl font-bold text-gray-700 mb-4 border-b border-gray-200 pb-2 flex items-center gap-2"><span class="bg-gray-600 w-2 h-6 rounded"></span>Outras Capelas</h2>${otherCapelasHtml}</div>`;
        
        if (searchInput.value) {
            lastSearchTerm = ''; 
            performSearch(0);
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
                if (schedule[currentAddContext.evt][currentAddContext.slot].some(p => p.norm === norm)) return alert('Essa pessoa já está neste horário!');
                if (!isCapelaSlot(currentAddContext.slot)) {
                    if (role === 'COROINHA' && schedule[currentAddContext.evt][currentAddContext.slot].filter(p => p.role === 'COROINHA').length >= 5) return alert('Limite de 5 coroinhas atingido.');
                    if (schedule[currentAddContext.evt][currentAddContext.slot].length >= totalMax && !confirm(`Já tem ${totalMax} pessoas. Continuar?`)) return;
                }
                schedule[currentAddContext.evt][currentAddContext.slot].push({ name, norm, role, obs: 'Adicionado Manualmente', slots: [], siblings: siblingsMap[norm] || [] });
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
    
    // --- BOTÃO RESETAR TUDO ---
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

    // --- FUNÇÃO RECUPERADA QUE DETECTA CLIQUES DE ADICIONAR E REMOVER ---
    container.addEventListener('click', (e) => {
        if(e.target.classList.contains('btn-remove')) {
            const { evt, slot, idx } = e.target.dataset;
            schedule[evt][slot].splice(idx, 1);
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