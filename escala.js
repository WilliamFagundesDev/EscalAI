document.addEventListener('DOMContentLoaded', () => {
    window.renderHeader('escala');

    let schedule = {};
    let config = { max: 3 };
    let respostas = [];
    let cadastro = [];
    let overrides = {};
    let siblingsMap = {};

    // Elementos
    const container = document.getElementById('schedule-container');
    const configVal = document.getElementById('config-val');
    const btnInc = document.getElementById('btn-inc');
    const btnDec = document.getElementById('btn-dec');
    const btnGen = document.getElementById('btn-generate');

    // Carregar Dados
    const loadData = () => {
        const r = localStorage.getItem('coroinhas_respostas');
        const c = localStorage.getItem('coroinhas_cadastro');
        const o = localStorage.getItem('coroinhas_overrides');
        if (r) respostas = JSON.parse(r);
        if (c) cadastro = JSON.parse(c);
        if (o) overrides = JSON.parse(o);
        
        siblingsMap = window.calculateSiblings(cadastro, overrides);
    };

    // Gerar Escala (Lógica)
    const generate = () => {
        if(respostas.length === 0) return alert("Faltam as respostas! Vá na página inicial.");

        // Filtros (EM MAIÚSCULO)
        const ignore = ['CARIMBO', 'FUNÇÃO', 'NOME', 'OBSERVAÇÕES', 'OBS', 'EMAIL', 'E-MAIL'];
        const headers = Object.keys(respostas[0]).filter(k => !ignore.some(i => k.includes(i)));
        
        const newSched = {};

        headers.forEach(eventCol => {
            newSched[eventCol] = {};
            const slotsLoad = {}; 
            const assigned = new Set(); 

            // Prepara lista de candidatos
            let candidates = respostas.map(row => {
                const raw = row[eventCol];
                // Verifica "NÃO POSSO" em maiúsculo
                if(!raw || raw.includes("NÃO POSSO") || raw.trim() === "") return null;

                const nomeKey = Object.keys(row).find(k => k.includes('NOME'));
                const funcKey = Object.keys(row).find(k => k.includes('FUNÇÃO') || k.includes('FUNCAO'));
                const obsKey = Object.keys(row).find(k => k.includes('OBSERVAÇ') || k.includes('OBS'));

                const name = row[nomeKey];
                
                // PROTEÇÃO: Ignora nomes inválidos
                if (window.isInvalidName(name)) return null;

                const norm = window.normalizeName(name);
                
                return {
                    name,
                    norm,
                    role: row[funcKey] || 'COROINHA',
                    obs: row[obsKey] || '',
                    slots: raw.split(',').map(s => s.trim()),
                    siblings: siblingsMap[norm] || []
                };
            }).filter(c => c);

            // Inicializa slots
            candidates.forEach(c => c.slots.forEach(s => {
                if(!newSched[eventCol][s]) {
                    newSched[eventCol][s] = [];
                    slotsLoad[s] = 0;
                }
            }));

            // Ordenação
            candidates.sort((a, b) => {
                if (a.siblings.length > 0 && b.siblings.length === 0) return -1;
                if (a.siblings.length === 0 && b.siblings.length > 0) return 1;
                return a.slots.length - b.slots.length;
            });

            // Alocação
            for (const cand of candidates) {
                if(assigned.has(cand.norm)) continue;
                let bestSlot = null;

                // Tenta achar irmão
                if(cand.siblings.length > 0) {
                    for(const s in newSched[eventCol]) {
                        const peopleHere = newSched[eventCol][s];
                        const hasBro = peopleHere.some(p => cand.siblings.includes(window.normalizeName(p.name)));
                        if(hasBro && cand.slots.includes(s) && slotsLoad[s] < config.max) {
                            bestSlot = s;
                            break;
                        }
                    }
                }

                // Se não, o mais vazio
                if(!bestSlot) {
                    const valid = cand.slots.filter(s => newSched[eventCol][s]);
                    valid.sort((a, b) => slotsLoad[a] - slotsLoad[b]); 
                    for(const s of valid) {
                        if(slotsLoad[s] < config.max) {
                            bestSlot = s;
                            break;
                        }
                    }
                }

                if(bestSlot) {
                    newSched[eventCol][bestSlot].push(cand);
                    assigned.add(cand.norm);
                    slotsLoad[bestSlot]++;
                }
            }
        });

        schedule = newSched;
        renderSchedule();
    };

    // Renderiza Escala no DOM
    const renderSchedule = () => {
        container.innerHTML = '';
        
        Object.entries(schedule).forEach(([evtName, slots]) => {
            const card = document.createElement('div');
            card.className = "bg-white border border-slate-300 rounded-lg overflow-hidden page-break shadow-sm";
            
            let slotsHtml = '';
            
            Object.entries(slots).sort().forEach(([slotName, people]) => {
                let peopleHtml = '';
                
                people.forEach((p, idx) => {
                    let alertSib = false;
                    if(p.siblings.length > 0) {
                        const broHere = people.some(o => o !== p && p.siblings.includes(window.normalizeName(o.name)));
                        if(!broHere) alertSib = true;
                    }

                    const roleColor = p.role.includes('CERIMONI') ? 'bg-purple-500' : 
                                      p.role.includes('MIRIM') ? 'bg-emerald-400' : 'bg-blue-500';

                    peopleHtml += `
                        <div class="relative group border border-slate-200 p-2 rounded-lg flex gap-3 bg-white print:border-slate-400 shadow-sm hover:shadow-md transition-all">
                            <div class="w-1.5 self-stretch rounded-full ${roleColor} print:bg-black"></div>
                            <div class="flex-1 min-w-0">
                                <div class="font-bold text-sm text-slate-800 leading-tight">${p.name}</div>
                                <div class="flex flex-wrap gap-1 mt-1">
                                    <span class="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-1.5 rounded">${p.role}</span>
                                    ${alertSib ? '<span class="text-[10px] text-amber-700 bg-amber-50 px-1.5 rounded border border-amber-200 font-bold flex items-center gap-1">⚠️ SEPARADO</span>' : ''}
                                    ${p.obs ? `<span class="text-[10px] text-blue-600 bg-blue-50 px-1.5 rounded truncate max-w-full border border-blue-100" title="${p.obs}">OBS</span>` : ''}
                                </div>
                            </div>
                            <button data-evt="${evtName}" data-slot="${slotName}" data-idx="${idx}" class="btn-remove text-red-400 hover:text-red-600 hover:bg-red-50 p-1 rounded opacity-0 group-hover:opacity-100 transition-all absolute top-1 right-1 no-print font-bold">×</button>
                        </div>
                    `;
                });

                // Vagas
                const emptySlots = Math.max(0, config.max - people.length);
                for(let i=0; i<emptySlots; i++) {
                    peopleHtml += `<div class="border border-dashed border-slate-300 rounded-lg p-2 text-center text-xs text-slate-300 select-none no-print">VAGA LIVRE</div>`;
                }

                slotsHtml += `
                    <div class="p-4 hover:bg-slate-50 transition-colors">
                        <div class="flex justify-between items-center mb-2">
                            <span class="px-3 py-1 bg-blue-100 text-blue-800 text-sm font-bold rounded print:bg-white print:text-black print:p-0 border border-blue-200 print:border-none">${slotName}</span>
                            ${people.length > config.max ? '<span class="text-xs text-red-600 font-bold bg-red-50 px-2 rounded no-print">ACIMA DO LIMITE</span>' : ''}
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                            ${peopleHtml}
                        </div>
                    </div>
                `;
            });

            card.innerHTML = `
                <div class="bg-slate-800 text-white p-2 text-center font-bold uppercase text-sm tracking-wide print:bg-slate-200 print:text-black print:border-b print:border-black">
                    ${evtName}
                </div>
                <div class="divide-y divide-slate-100">
                    ${slotsHtml || '<div class="p-4 text-center italic text-slate-400">NINGUÉM DISPONÍVEL</div>'}
                </div>
            `;
            container.appendChild(card);
        });
    };

    // Event Listeners
    btnInc.onclick = () => { config.max++; configVal.innerText = config.max; };
    btnDec.onclick = () => { config.max = Math.max(1, config.max - 1); configVal.innerText = config.max; };
    btnGen.onclick = generate;

    container.addEventListener('click', (e) => {
        if(e.target.classList.contains('btn-remove')) {
            const { evt, slot, idx } = e.target.dataset;
            schedule[evt][slot].splice(idx, 1);
            renderSchedule();
        }
    });

    loadData();
});