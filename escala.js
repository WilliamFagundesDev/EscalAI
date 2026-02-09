document.addEventListener('DOMContentLoaded', () => {
    window.renderHeader('escala');

    let schedule = {};
    let quotas = { 'CERIMONIARIO': 2, 'COROINHA': 3, 'MIRIM': 1 };
    let totalMax = 6; 

    let respostas = [];
    let cadastro = [];
    let overrides = {};
    let siblingsMap = {};
    let roleMap = {}; 
    let activeMonth = '';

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
    const warningSection = document.getElementById('warning-alerts-section');
    const warningGrid = document.getElementById('alerts-warning-grid');
    const btnToggleWarnings = document.getElementById('btn-toggle-warnings');
    const warningsContent = document.getElementById('warnings-content');
    const warningsSummaryText = document.getElementById('warnings-summary-text');
    const iconChevron = document.getElementById('icon-chevron');

    // Botões
    const btnResetAll = document.getElementById('btn-reset-all');
    const btnExport = document.getElementById('btn-export');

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

    // --- HELPER: DETECTOR DE CATEGORIA DE LOCAL ---
    const getSlotCategory = (slotName) => {
        if (!slotName) return 'MAIN';
        const s = slotName.toUpperCase();
        
        // Prioridade de detecção
        if (s.includes('APARECIDA')) return 'APARECIDA';
        if (s.includes('SÃO JOSÉ') || s.includes('SAO JOSE') || s.includes('OPERÁRIO') || s.includes('OPERARIO')) return 'SAO_JOSE';
        
        // Genérico para outras capelas se houver
        if (s.includes('CAPELA')) return 'OUTRAS_CAPELAS';
        
        return 'MAIN';
    };

    // Helper antigo para lógica booleana rápida
    const isCapelaSlot = (slotName) => {
        return getSlotCategory(slotName) !== 'MAIN';
    };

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
        const targetParts = responseName.split(' ').filter(p => p.length > 2);
        if (targetParts.length === 0) return null;

        let bestMatch = null;
        let maxScore = 0;

        cadastroNames.forEach(cadName => {
            const cadParts = cadName.split(' ').filter(p => p.length > 2);
            let matches = 0;
            
            targetParts.forEach(tp => {
                if (cadParts.includes(tp)) matches++;
            });

            const score = matches / Math.max(targetParts.length, cadParts.length);

            if (score > 0.65 && score > maxScore) {
                maxScore = score;
                bestMatch = cadName;
            }
        });

        return bestMatch;
    };

    // --- CORREÇÃO DE ENCODING RECURSIVA ---
    const deepFixEncoding = (data) => {
        if (Array.isArray(data)) {
            return data.map(item => deepFixEncoding(item));
        } else if (typeof data === 'object' && data !== null) {
            const newObj = {};
            Object.keys(data).forEach(key => {
                const fixedKey = window.fixEncoding(key);
                newObj[fixedKey] = deepFixEncoding(data[key]);
            });
            return newObj;
        } else if (typeof data === 'string') {
            return window.fixEncoding(data);
        }
        return data;
    };

    // --- CARREGAMENTO ---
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
        if (savedActive && months.includes(savedActive)) {
            monthSelect.value = savedActive;
        } else {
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
            console.log("Escala salva encontrada para", activeMonth);
            schedule = JSON.parse(savedSchedule); 
            renderSchedule();
            regenerateAlertsOnly(); 
        } else {
            container.innerHTML = `
                <div class="text-center p-12 bg-white rounded-xl border border-dashed border-slate-300">
                    <p class="text-slate-500 font-medium">Dados carregados para ${activeMonth.split('-').reverse().join('/')}.</p>
                    <p class="text-slate-400 text-sm mt-2">Clique em "Gerar Escala" para criar uma nova distribuição.</p>
                </div>
            `;
            alertsContainer.classList.add('hidden');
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
        const ignore = ['CARIMBO', 'FUNÇÃO', 'NOME', 'OBSERVAÇÕES', 'OBS', 'EMAIL', 'E-MAIL', 'TELEFONE', 'FUNÃ'];
        const headers = Object.keys(respostas[0]).filter(k => !ignore.some(i => k.toUpperCase().includes(i)));
        
        const cadastroNorms = Object.keys(roleMap);

        let allValid = [];
        headers.forEach(eventCol => {
            let candidates = respostas.map(row => {
                const raw = row[eventCol];
                if (!raw || raw.trim() === "") return null;
                const rawUpper = raw.toUpperCase();
                if (rawUpper.includes("NÃO POSSO") || rawUpper.includes("NAO POSSO")) return null;

                const nomeKey = Object.keys(row).find(k => k.includes('NOME'));
                const name = row[nomeKey];
                if (window.isInvalidName(name)) return null;

                let norm = window.normalizeName(name);
                if (!roleMap[norm]) {
                    const match = findBestNameMatch(norm, cadastroNorms);
                    if (match) norm = match; 
                }

                const realRole = roleMap[norm] || 'COROINHA';
                const obsKey = Object.keys(row).find(k => k.includes('OBSERVAÇ') || k.includes('OBS'));
                const validSlots = raw.split(',').map(s => s.trim()).filter(s => {
                    const su = s.toUpperCase();
                    return s.length < 30 && !su.includes('NÃO') && !su.includes('NAO');
                });
                if (validSlots.length === 0) return null;

                return {
                    name: window.fixEncoding(name), 
                    norm, 
                    role: realRole,
                    event: eventCol,
                    obs: row[obsKey] || '',
                    slots: validSlots,
                    siblings: siblingsMap[norm] || []
                };
            }).filter(c => c);
            allValid = allValid.concat(candidates);
        });
        return allValid;
    };

    const regenerateAlertsOnly = () => {
        const allCandidates = prepareAllCandidates();
        const assignedTotal = new Set();
        Object.values(schedule).forEach(slots => {
            Object.values(slots).forEach(people => {
                people.forEach(p => assignedTotal.add(p.norm));
            });
        });
        generateAlerts(allCandidates, assignedTotal, schedule);
    };

    const generateAlerts = (allCandidates, assignedSet, currentSchedule) => {
        criticalGrid.innerHTML = '';
        warningGrid.innerHTML = '';
        
        let criticalCount = 0;
        let warningCount = 0;

        const uniqueCandidates = new Set();
        const candidateMap = {}; 
        const availabilityMap = {}; 

        allCandidates.forEach(c => {
            if (!uniqueCandidates.has(c.norm)) {
                uniqueCandidates.add(c.norm);
                candidateMap[c.norm] = c;
            }
            if (!availabilityMap[c.norm]) availabilityMap[c.norm] = [];
            const cleanEvent = c.event.replace(/FUNÃ.*?O/g, '').trim();
            c.slots.forEach(s => {
                const targetId = 'target-' + window.normalizeName(c.event) + '-' + window.normalizeName(s);
                availabilityMap[c.norm].push({
                    label: `${cleanEvent} - ${s}`,
                    targetId: targetId
                });
            });
        });

        uniqueCandidates.forEach(normName => {
            if (!assignedSet.has(normName)) {
                criticalCount++;
                const p = candidateMap[normName];
                const availList = availabilityMap[normName] || [];
                const safeId = normName.replace(/[^a-zA-Z0-9]/g, '');
                const alertId = `crit-${safeId}`;

                const buttonsHtml = availList.map(item => `
                    <button onclick="window.scrollToSlot('${item.targetId}')" 
                        class="block w-full text-left text-[11px] bg-slate-50 hover:bg-slate-100 text-slate-700 py-2 px-3 rounded border border-slate-200 mb-1 transition-colors flex items-center gap-2 group">
                        <span class="text-blue-500 group-hover:translate-x-1 transition-transform">➤</span> 
                        ${item.label}
                    </button>
                `).join('');

                criticalGrid.innerHTML += `
                    <div class="bg-white border border-red-100 rounded-lg shadow-sm overflow-hidden">
                        <div class="p-3 flex items-start gap-3 cursor-pointer hover:bg-red-50 transition-colors" onclick="window.toggleAlertDetails('${alertId}')">
                            <div class="text-red-500 font-bold mt-0.5">!</div>
                            <div class="flex-1">
                                <div class="font-bold text-red-700 text-sm">${p.name}</div>
                                <div class="text-xs text-red-600 mt-1 flex items-center gap-1">
                                    Disponível, mas sem vaga. 
                                    <span class="font-bold underline cursor-pointer">Ver horários <span id="icon-${alertId}">▼</span></span>
                                </div>
                            </div>
                        </div>
                        <div id="${alertId}" class="hidden bg-slate-50/50 p-2 border-t border-red-100 max-h-60 overflow-y-auto">
                            ${buttonsHtml}
                        </div>
                    </div>
                `;
            }
        });

        const usageCount = {};
        Object.values(currentSchedule).forEach(slots => {
            Object.values(slots).forEach(people => {
                people.forEach(p => {
                    usageCount[p.norm] = (usageCount[p.norm] || 0) + 1;
                });
            });
        });

        const sortedUsage = Object.entries(usageCount)
            .sort(([, countA], [, countB]) => countB - countA);

        sortedUsage.forEach(([norm, count]) => {
            if (count > 1) {
                warningCount++;
                const originalName = candidateMap[norm] ? candidateMap[norm].name : norm;
                warningGrid.innerHTML += `
                    <div class="bg-white border border-blue-100 p-3 rounded-lg flex items-start gap-3 shadow-sm">
                        <div class="text-blue-500 mt-0.5 font-bold text-xs bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">${count}x</div>
                        <div class="min-w-0">
                            <div class="font-bold text-blue-700 text-sm truncate w-full" title="${originalName}">${originalName}</div>
                            <div class="text-xs text-blue-600 mt-1">Escalado em ${count} missas.</div>
                        </div>
                    </div>
                `;
            }
        });

        if (criticalCount > 0 || warningCount > 0) {
            alertsContainer.classList.remove('hidden');
            if (criticalCount > 0) criticalSection.classList.remove('hidden');
            else criticalSection.classList.add('hidden');
            
            if (warningCount > 0) {
                warningSection.classList.remove('hidden');
                warningsSummaryText.innerText = `⚠️ ${warningCount} Alertas de Dobra/Frequência`;
                warningsContent.classList.add('hidden');
                iconChevron.style.transform = 'rotate(0deg)';
            } else {
                warningSection.classList.add('hidden');
            }
        } else {
            alertsContainer.classList.add('hidden');
        }
    };

    btnToggleWarnings.addEventListener('click', () => {
        const isHidden = warningsContent.classList.contains('hidden');
        if (isHidden) {
            warningsContent.classList.remove('hidden');
            iconChevron.style.transform = 'rotate(180deg)';
        } else {
            warningsContent.classList.add('hidden');
            iconChevron.style.transform = 'rotate(0deg)';
        }
    });

    const generate = () => {
        if(respostas.length === 0) return alert("Faltam as respostas! Selecione um mês válido.");
        const ignore = ['CARIMBO', 'FUNÇÃO', 'NOME', 'OBSERVAÇÕES', 'OBS', 'EMAIL', 'E-MAIL', 'TELEFONE', 'FUNÃ'];
        const headers = Object.keys(respostas[0]).filter(k => !ignore.some(i => k.toUpperCase().includes(i)));
        
        const newSched = {};
        const assignedTotal = new Set();
        let allValidCandidates = []; 

        allValidCandidates = prepareAllCandidates();

        headers.forEach(eventCol => {
            newSched[eventCol] = {};
            const assignedInThisEvent = new Set();

            let candidates = allValidCandidates.filter(c => c.event === eventCol);

            candidates.forEach(c => c.slots.forEach(s => {
                if(!newSched[eventCol][s]) newSched[eventCol][s] = [];
            }));

            // Ordena candidatos
            candidates.sort((a, b) => {
                // Tem irmão?
                if (a.siblings.length > 0 && b.siblings.length === 0) return -1;
                if (a.siblings.length === 0 && b.siblings.length > 0) return 1;
                // Cargo
                if (a.role === 'CERIMONIARIO' && b.role !== 'CERIMONIARIO') return -1;
                if (a.role !== 'CERIMONIARIO' && b.role === 'CERIMONIARIO') return 1;
                return a.slots.length - b.slots.length;
            });

            for (const cand of candidates) {
                if(assignedInThisEvent.has(cand.norm)) continue;
                let bestSlot = null;
                let bestScore = -9999; 

                for (const slot of cand.slots) {
                    if (!newSched[eventCol][slot]) continue; 
                    const currentList = newSched[eventCol][slot];
                    const currentTotal = currentList.length;
                    
                    const isCapela = isCapelaSlot(slot);
                    
                    // Sem limite para Capela, mas respeita limite para Missa Comum
                    if (!isCapela && currentTotal >= totalMax) continue;

                    let score = 0;

                    // --- PRIORIDADE MÁXIMA E ABSOLUTA PARA CAPELA ---
                    // Se o jovem marcou Capela, ele ganha 5000 pontos. Isso vence qualquer outro critério.
                    if (isCapela) score += 5000;

                    if (!assignedTotal.has(cand.norm)) score += 200;
                    
                    const countRole = currentList.filter(p => p.role === cand.role).length;
                    const roleLimit = quotas[cand.role] || 3;
                    if (countRole < roleLimit) score += 50; 
                    else score -= 10; 
                    
                    if (cand.siblings.length > 0) {
                        const siblingsInSlot = currentList.filter(p => cand.siblings.includes(p.norm));
                        if (siblingsInSlot.length > 0) score += 100;
                    }
                    
                    score -= (currentTotal * 2);
                    
                    if (score > bestScore) {
                        bestScore = score;
                        bestSlot = slot;
                    }
                }
                
                if(bestSlot) {
                    newSched[eventCol][bestSlot].push(cand);
                    assignedInThisEvent.add(cand.norm);
                    assignedTotal.add(cand.norm);
                }
            }
        });

        schedule = newSched;
        if (activeMonth) localStorage.setItem(`coroinhas_schedule_${activeMonth}`, JSON.stringify(schedule));
        renderSchedule();
        generateAlerts(allValidCandidates, assignedTotal, schedule);
    };

    const createCardHtml = (evtName, slotName, people, freqMap, isCapela, targetId) => {
        const roleColor = (role) => {
            if(role === 'CERIMONIARIO') return 'bg-gray-900';
            if(role === 'MIRIM') return 'bg-sky-300';
            return 'bg-red-500';
        };

        let peopleHtml = '';
        
        people.forEach((p, idx) => {
            let alertSib = false;
            if(p.siblings.length > 0) {
                const broHere = people.some(o => o !== p && p.siblings.includes(o.norm));
                if(!broHere) alertSib = true;
            }

            const availabilityStr = p.slots && p.slots.length > 0 ? p.slots.join(', ') : 'Não informado';
            const freq = freqMap[p.norm] || 0;

            peopleHtml += `
                <div class="relative group border border-slate-200 p-2 rounded-lg flex gap-3 bg-white print:border-slate-400 shadow-sm hover:shadow-md transition-all">
                    <div class="tooltip-availability">
                        Disponibilidade: ${availabilityStr}
                    </div>
                    <div class="w-1.5 self-stretch rounded-full ${roleColor(p.role)} print:bg-black"></div>
                    <div class="flex-1 min-w-0">
                        <div class="font-bold text-sm text-slate-800 leading-tight">${p.name}</div>
                        <div class="flex flex-wrap items-center gap-1 mt-1">
                            <span class="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-1.5 rounded">${p.role}</span>
                            <span class="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-1.5 rounded shadow-sm" title="Total de vezes nesta escala">
                                ${freq}x
                            </span>
                            ${alertSib ? '<span class="text-[10px] text-amber-700 bg-amber-50 px-1.5 rounded border border-amber-200 font-bold flex items-center gap-1">⚠️ SEPARADO</span>' : ''}
                            ${p.obs ? `<span class="text-[10px] text-blue-600 bg-blue-50 px-1.5 rounded truncate max-w-full border border-blue-100" title="${p.obs}">OBS</span>` : ''}
                        </div>
                    </div>
                    <button data-evt="${evtName}" data-slot="${slotName}" data-idx="${idx}" class="btn-remove text-red-400 hover:text-red-600 hover:bg-red-50 p-1 rounded opacity-0 group-hover:opacity-100 transition-all absolute top-1 right-1 no-print font-bold">×</button>
                </div>
            `;
        });

        const emptySlots = isCapela ? 0 : Math.max(0, totalMax - people.length);
        for(let i=0; i<emptySlots; i++) {
            peopleHtml += `
            <div data-evt="${evtName}" data-slot="${slotName}" 
                 class="btn-add-manual cursor-pointer hover:bg-slate-50 border border-dashed border-slate-300 hover:border-blue-400 hover:text-blue-500 transition-colors rounded-lg p-2 text-center text-xs text-slate-300 select-none no-print flex items-center justify-center group">
                 <span class="group-hover:hidden">VAGA LIVRE</span>
                 <span class="hidden group-hover:inline font-bold">+ ADICIONAR</span>
            </div>`;
        }

        if (isCapela || people.length >= totalMax) {
             peopleHtml += `
            <div data-evt="${evtName}" data-slot="${slotName}" 
                 class="btn-add-manual cursor-pointer hover:bg-blue-50 border border-dashed border-blue-200 hover:border-blue-400 text-blue-400 transition-colors rounded-lg p-2 text-center text-xs select-none no-print flex items-center justify-center font-bold">
                 + ADICIONAR
            </div>`;
        }

        return `
            <div id="${targetId}" class="p-4 hover:bg-slate-50 transition-colors border-b last:border-0 border-slate-100 transition-all duration-500">
                <div class="flex justify-between items-center mb-3">
                    <span class="px-3 py-1 bg-blue-100 text-blue-800 text-sm font-bold rounded print:bg-white print:text-black print:p-0 border border-blue-200 print:border-none uppercase tracking-wider">
                        ${slotName}
                    </span>
                    <div class="text-[10px] font-bold text-slate-400 uppercase tracking-widest no-print">
                        ${people.length}${isCapela ? '' : '/' + totalMax} Alocados
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    ${peopleHtml}
                </div>
            </div>
        `;
    };

    const renderSchedule = () => {
        container.innerHTML = '';
        
        const freqMap = {};
        Object.values(schedule).forEach(slots => {
            Object.values(slots).forEach(people => {
                people.forEach(p => {
                    freqMap[p.norm] = (freqMap[p.norm] || 0) + 1;
                });
            });
        });
        
        // Buckets para separação
        let mainHtml = '';
        let saoJoseHtml = '';
        let aparecidaHtml = '';
        let otherCapelasHtml = '';

        let hasSaoJose = false;
        let hasAparecida = false;
        let hasOtherCapelas = false;

        Object.entries(schedule).forEach(([evtName, slots]) => {
            if (Object.keys(slots).length === 0) return;

            const cleanTitle = evtName.replace(/FUNÃ.*?O/g, '').trim(); 
            
            // Sub-buckets por evento
            let evtMain = '';
            let evtSaoJose = '';
            let evtAparecida = '';
            let evtOther = '';

            Object.entries(slots).sort().forEach(([slotName, people]) => {
                // Ordena pessoas
                people.sort((a, b) => {
                    const roles = {'CERIMONIARIO': 1, 'COROINHA': 2, 'MIRIM': 3};
                    return (roles[a.role] || 4) - (roles[b.role] || 4);
                });

                const targetId = 'target-' + window.normalizeName(evtName) + '-' + window.normalizeName(slotName);
                const category = getSlotCategory(slotName);
                const isCapela = category !== 'MAIN';

                const cardContent = createCardHtml(evtName, slotName, people, freqMap, isCapela, targetId);

                if (category === 'SAO_JOSE') {
                    evtSaoJose += cardContent;
                    hasSaoJose = true;
                } else if (category === 'APARECIDA') {
                    evtAparecida += cardContent;
                    hasAparecida = true;
                } else if (category === 'OUTRAS_CAPELAS') {
                    evtOther += cardContent;
                    hasOtherCapelas = true;
                } else {
                    evtMain += cardContent;
                }
            });

            // Monta os blocos deste evento
            if (evtMain) {
                mainHtml += `
                    <div class="bg-white border border-slate-300 rounded-lg overflow-hidden page-break shadow-sm mb-6">
                        <div class="bg-slate-800 text-white p-3 text-center font-bold uppercase text-sm tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black">
                            ${cleanTitle}
                        </div>
                        <div>${evtMain}</div>
                    </div>
                `;
            }
            if (evtSaoJose) {
                saoJoseHtml += `
                    <div class="bg-white border border-blue-300 rounded-lg overflow-hidden page-break shadow-sm mb-6">
                        <div class="bg-blue-700 text-white p-3 text-center font-bold uppercase text-sm tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black">
                            ${cleanTitle}
                        </div>
                        <div>${evtSaoJose}</div>
                    </div>
                `;
            }
            if (evtAparecida) {
                aparecidaHtml += `
                    <div class="bg-white border border-emerald-300 rounded-lg overflow-hidden page-break shadow-sm mb-6">
                        <div class="bg-emerald-700 text-white p-3 text-center font-bold uppercase text-sm tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black">
                            ${cleanTitle}
                        </div>
                        <div>${evtAparecida}</div>
                    </div>
                `;
            }
            if (evtOther) {
                otherCapelasHtml += `
                    <div class="bg-white border border-gray-300 rounded-lg overflow-hidden page-break shadow-sm mb-6">
                        <div class="bg-gray-600 text-white p-3 text-center font-bold uppercase text-sm tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black">
                            ${cleanTitle}
                        </div>
                        <div>${evtOther}</div>
                    </div>
                `;
            }
        });

        // 1. Escala Paroquial
        container.innerHTML = `
            <div class="mb-12">
                <h2 class="text-xl font-bold text-slate-700 mb-4 border-b pb-2 flex items-center gap-2">
                    <span class="bg-slate-700 w-2 h-6 rounded"></span>
                    Escala Paroquial (Missas)
                </h2>
                ${mainHtml || '<div class="text-center text-slate-400 italic">Nenhuma missa comum alocada.</div>'}
            </div>
        `;

        // 2. Capela São José
        if (hasSaoJose) {
            container.innerHTML += `
                <div class="mt-12 page-break-before">
                    <h2 class="text-xl font-bold text-blue-700 mb-4 border-b border-blue-200 pb-2 flex items-center gap-2">
                        <span class="bg-blue-600 w-2 h-6 rounded"></span>
                        Capela São José Operário
                    </h2>
                    ${saoJoseHtml}
                </div>
            `;
        }

        // 3. Capela Aparecida
        if (hasAparecida) {
            container.innerHTML += `
                <div class="mt-12 page-break-before">
                    <h2 class="text-xl font-bold text-emerald-700 mb-4 border-b border-emerald-200 pb-2 flex items-center gap-2">
                        <span class="bg-emerald-600 w-2 h-6 rounded"></span>
                        Capela N. S. Aparecida
                    </h2>
                    ${aparecidaHtml}
                </div>
            `;
        }

        // 4. Outras (se houver)
        if (hasOtherCapelas) {
            container.innerHTML += `
                <div class="mt-12 page-break-before">
                    <h2 class="text-xl font-bold text-gray-700 mb-4 border-b border-gray-200 pb-2 flex items-center gap-2">
                        <span class="bg-gray-600 w-2 h-6 rounded"></span>
                        Outras Capelas
                    </h2>
                    ${otherCapelasHtml}
                </div>
            `;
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

    const closeAddModal = () => {
        addModal.classList.add('hidden');
    };

    addSearchInput.addEventListener('input', (e) => {
        const term = e.target.value.toUpperCase();
        if (term.length < 2) {
            addResultsList.innerHTML = '<div class="p-8 text-center text-slate-400 text-sm">Digite mais letras...</div>';
            return;
        }

        const results = cadastro.filter(p => {
            const nomeKey = Object.keys(p).find(k => k.includes('NOME'));
            return p[nomeKey] && p[nomeKey].toUpperCase().includes(term);
        }).slice(0, 10); 

        if (results.length === 0) {
            addResultsList.innerHTML = '<div class="p-8 text-center text-slate-400 text-sm">Ninguém encontrado.</div>';
            return;
        }

        addResultsList.innerHTML = '';
        results.forEach(p => {
            const nomeKey = Object.keys(p).find(k => k.includes('NOME'));
            const name = window.fixEncoding(p[nomeKey]); 
            const norm = window.normalizeName(name);
            const role = roleMap[norm] || 'COROINHA';

            const item = document.createElement('div');
            item.className = "p-3 hover:bg-blue-50 cursor-pointer border-b border-slate-100 flex justify-between items-center transition-colors";
            item.innerHTML = `
                <div>
                    <div class="font-bold text-slate-700">${name}</div>
                    <div class="text-xs text-slate-500 uppercase">${role}</div>
                </div>
                <button class="text-xs font-bold bg-white border border-slate-300 text-slate-600 px-3 py-1 rounded hover:bg-blue-600 hover:text-white hover:border-blue-600 transition-all">
                    ESCOLHER
                </button>
            `;
            
            item.addEventListener('click', () => confirmAddPerson(name, norm, role));
            addResultsList.appendChild(item);
        });
    });

    const confirmAddPerson = (name, norm, role) => {
        const { evt, slot } = currentAddContext;
        const alreadyInSlot = schedule[evt][slot].some(p => p.norm === norm);
        if (alreadyInSlot) {
            alert('Essa pessoa já está neste horário!');
            return;
        }

        const newPerson = {
            name: name,
            norm: norm,
            role: role,
            obs: 'Adicionado Manualmente',
            slots: [], 
            siblings: siblingsMap[norm] || []
        };

        schedule[evt][slot].push(newPerson);
        
        if (activeMonth) localStorage.setItem(`coroinhas_schedule_${activeMonth}`, JSON.stringify(schedule));
        renderSchedule();
        regenerateAlertsOnly();
        closeAddModal();
    };

    // --- EVENT LISTENERS ---

    // Exportar Excel
    if (btnExport) {
        btnExport.addEventListener('click', () => {
            if (Object.keys(schedule).length === 0) return alert("Não há escala gerada para exportar!");
            
            const wb = XLSX.utils.book_new();
            const exportData = [['EVENTO / MISSA', 'HORÁRIO', 'FUNÇÃO', 'NOME', 'OBSERVAÇÕES', 'LOCAL']];

            // Ordenação dos eventos
            const sortedEvents = Object.keys(schedule).sort();

            sortedEvents.forEach(evt => {
                const slots = schedule[evt];
                // Ordenação na exportação: Capelas por último
                const sortedSlots = Object.keys(slots).sort((a, b) => {
                    const catA = getSlotCategory(a);
                    const catB = getSlotCategory(b);
                    if (catA === 'MAIN' && catB !== 'MAIN') return -1;
                    if (catA !== 'MAIN' && catB === 'MAIN') return 1;
                    return a.localeCompare(b);
                });

                sortedSlots.forEach(slot => {
                    const people = slots[slot];
                    const roleOrder = {'CERIMONIARIO': 1, 'COROINHA': 2, 'MIRIM': 3};
                    const sortedPeople = [...people].sort((a, b) => (roleOrder[a.role] || 9) - (roleOrder[b.role] || 9));
                    const location = getSlotCategory(slot) === 'MAIN' ? 'Paróquia' : slot;

                    sortedPeople.forEach(p => {
                        const cleanEvt = evt.replace(/FUNÃ.*?O/g, '').trim();
                        exportData.push([
                            cleanEvt,
                            slot,
                            p.role,
                            p.name,
                            p.obs || '',
                            location
                        ]);
                    });
                });
            });

            const ws = XLSX.utils.aoa_to_sheet(exportData);
            
            const wscols = [
                {wch: 30}, 
                {wch: 15}, 
                {wch: 15}, 
                {wch: 40}, 
                {wch: 20},
                {wch: 25}
            ];
            ws['!cols'] = wscols;

            XLSX.utils.book_append_sheet(wb, ws, "Escala");
            XLSX.writeFile(wb, `Escala_Coroinhas_${activeMonth || 'Export'}.xlsx`);
        });
    }

    if (btnResetAll) {
        btnResetAll.addEventListener('click', () => {
            if (confirm("ATENÇÃO: Deseja realmente apagar TODO o histórico, cadastros e escalas salvas?\n\nIsso limpará completamente o sistema.")) {
                if (confirm("Confirmação Final: Tem certeza absoluta? Essa ação é irreversível e você perderá todos os dados.")) {
                    localStorage.clear();
                    alert("Sistema resetado com sucesso. Você será redirecionado para o início.");
                    window.location.href = 'index.html';
                }
            }
        });
    }

    btnCloseModal.addEventListener('click', closeAddModal);
    addModal.addEventListener('click', (e) => {
        if (e.target === addModal) closeAddModal();
    });

    btnInc.onclick = () => { totalMax++; configVal.innerText = totalMax; };
    btnDec.onclick = () => { totalMax = Math.max(1, totalMax - 1); configVal.innerText = totalMax; };
    btnGen.onclick = generate;
    
    monthSelect.addEventListener('change', loadData);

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
            const { evt, slot } = btnAdd.dataset;
            openAddModal(evt, slot);
        }
    });

    populateMonthSelector();
    loadData();
});