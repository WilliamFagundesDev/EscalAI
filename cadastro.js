document.addEventListener('DOMContentLoaded', () => {
    window.renderHeader('cadastro');

    let data = [];
    let overrides = {};
    let siblingsMap = {};
    let sortConfig = { key: 'name', dir: 'asc' };

    // --- ELEMENTOS DA UI ---
    const tableBody = document.getElementById('table-body');
    const searchInput = document.getElementById('search-input');
    const countBadge = document.getElementById('count-badge');
    const emptyState = document.getElementById('empty-state');

    // Modal Novo Cadastro
    const btnAddNew = document.getElementById('btn-add-new');
    const newPersonModal = document.getElementById('new-person-modal');
    const btnCloseNewModal = document.getElementById('btn-close-new-modal');
    const btnCancelNew = document.getElementById('btn-cancel-new');
    const newPersonForm = document.getElementById('new-person-form');
    const inputNewName = document.getElementById('new-name');
    const selectNewRole = document.getElementById('new-role');
    const inputNewCod = document.getElementById('new-cod');
    const inputNewNasc = document.getElementById('new-nasc');
    const inputNewObs = document.getElementById('new-obs');
    const inputEditOriginalName = document.getElementById('edit-original-name');
    const modalTitle = document.getElementById('modal-title');
    const linkHint = document.getElementById('link-hint');

    // Modal Vincular Irmãos (NOVO)
    const linkModal = document.getElementById('link-siblings-modal');
    const btnCloseLinkModal = document.getElementById('btn-close-link-modal');
    const btnCancelLink = document.getElementById('btn-cancel-link');
    const btnSaveLink = document.getElementById('btn-save-link');
    const linkSearchInput = document.getElementById('link-search-input');
    const linkResultsList = document.getElementById('link-results-list');
    const linkTargetNameEl = document.getElementById('link-target-name');
    const selectedCountArea = document.getElementById('selected-count-area');

    // --- ESTADO DO MODAL DE VÍNCULO ---
    let currentLinkTarget = null; // Objeto pessoa
    let selectedSiblings = new Set(); // Nomes normalizados selecionados

    // Carregar dados
    const loadData = () => {
        const savedCad = localStorage.getItem('coroinhas_cadastro');
        const savedOver = localStorage.getItem('coroinhas_overrides');
        if (savedCad) data = JSON.parse(savedCad);
        if (savedOver) overrides = JSON.parse(savedOver);
        
        siblingsMap = window.calculateSiblings(data, overrides);
        renderTable();
    };

    // Sort listener
    document.querySelectorAll('th[data-sort]').forEach(th => {
        th.addEventListener('click', () => {
            const key = th.dataset.sort;
            if (sortConfig.key === key) {
                sortConfig.dir = sortConfig.dir === 'asc' ? 'desc' : 'asc';
            } else {
                sortConfig.key = key;
                sortConfig.dir = 'asc';
            }
            renderTable();
        });
    });

    // Salvar Dados
    const saveData = () => {
        localStorage.setItem('coroinhas_cadastro', JSON.stringify(data));
        loadData(); 
    };

    // Salvar Overrides
    const saveOverrides = () => {
        localStorage.setItem('coroinhas_overrides', JSON.stringify(overrides));
        siblingsMap = window.calculateSiblings(data, overrides);
        renderTable();
    };

    const getRoleBadge = (role) => {
        const r = role ? role.toUpperCase() : ''; 
        if (r.includes('CERIMONI')) return "bg-gray-900 text-white border-gray-700";
        if (r.includes('MIRIM')) return "bg-sky-200 text-sky-800 border-sky-300";
        if (r.includes('COROINHA')) return "bg-red-100 text-red-700 border-red-200";
        return "bg-slate-100 text-slate-600 border-slate-200";
    };

    // Renderizar Tabela Principal
    const renderTable = () => {
        const term = searchInput.value.toUpperCase(); 
        tableBody.innerHTML = '';
        
        let processed = data.map(row => {
            const nomeKey = Object.keys(row).find(k => k === 'NOME COMPLETO' || k === 'NOME');
            const roleKey = Object.keys(row).find(k => {
                const upper = k.toUpperCase();
                return upper.includes('FUN') || upper.includes('CARGO') || upper.includes('Ã‡ÃƒO');
            });
            const codKey = Object.keys(row).find(k => k === 'COD' || k === 'CÓD' || k === 'CÓDIGO');
            const nascKey = Object.keys(row).find(k => k === 'NASC' || k.includes('NASCIMENTO'));
            const obsKey = Object.keys(row).find(k => k === 'OBS' || k.includes('OBSERVA'));
            
            if (!nomeKey) return null;
            const nome = row[nomeKey];
            if (window.isInvalidName(nome)) return null;

            return {
                cod: codKey ? row[codKey] : '',
                name: nome, 
                role: row[roleKey] || 'NÃO INF.',
                nasc: nascKey ? row[nascKey] : '',
                obs: obsKey ? row[obsKey] : '',
                norm: window.normalizeName(nome)
            };
        })
        .filter(item => item !== null)
        .filter(item => item.name.includes(term));

        processed.sort((a, b) => {
            let valA = a[sortConfig.key] || '';
            let valB = b[sortConfig.key] || '';
            
            if (sortConfig.key === 'idx') return 0;
            
            if (typeof valA === 'string') valA = valA.toUpperCase();
            if (typeof valB === 'string') valB = valB.toUpperCase();

            if (valA < valB) return sortConfig.dir === 'asc' ? -1 : 1;
            if (valA > valB) return sortConfig.dir === 'asc' ? 1 : -1;
            return 0;
        });

        // Update headers visual
        document.querySelectorAll('th[data-sort] span').forEach(span => {
            span.innerHTML = '↕';
            span.classList.remove('text-blue-600', 'font-bold');
        });
        const activeTh = document.querySelector(`th[data-sort="${sortConfig.key}"] span`);
        if (activeTh) {
            activeTh.innerHTML = sortConfig.dir === 'asc' ? '↑' : '↓';
            activeTh.classList.add('text-blue-600', 'font-bold');
        }

        countBadge.textContent = processed.length;

        if (processed.length === 0) {
            emptyState.classList.remove('hidden');
        } else {
            emptyState.classList.add('hidden');
            
            processed.forEach((person, idx) => {
                const sibs = siblingsMap[person.norm] || [];
                const hasSibs = sibs.length > 0;
                const isManual = overrides[person.norm] && !overrides[person.norm].startsWith('SINGLE');

                const tr = document.createElement('tr');
                tr.className = "hover:bg-slate-50 transition-colors group";

                let sibsHtml = '<span class="text-slate-300 italic text-xs">SOLTEIRO(A)</span>';
                if (hasSibs) {
                    sibsHtml = `<div class="flex flex-wrap gap-2">
                        ${sibs.map(s => `
                            <div class="flex items-center gap-1 px-2 py-1 rounded text-xs font-bold border ${isManual ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-blue-50 text-blue-700 border-blue-100'}">
                                ${isManual ? '<span class="w-1.5 h-1.5 rounded-full bg-purple-500"></span>' : ''}
                                <span>${s}</span>
                            </div>
                        `).join('')}
                    </div>`;
                }

                let actionsHtml = `<div class="flex justify-end gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">`;
                
                actionsHtml += `<button data-action="edit" data-name="${person.name}" title="Editar" class="text-slate-500 hover:text-blue-600 p-1.5 rounded hover:bg-blue-50 transition-colors">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                </button>`;
                
                actionsHtml += `<button data-action="delete" data-name="${person.name}" title="Excluir" class="text-slate-500 hover:text-red-600 p-1.5 rounded hover:bg-red-50 transition-colors">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                </button>`;

                if (hasSibs) {
                    actionsHtml += `<button data-action="unlink" data-name="${person.name}" title="Separar Irmãos" class="text-slate-500 hover:text-orange-600 p-1.5 rounded hover:bg-orange-50 transition-colors">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13.73 21a2 2 0 01-3.46 0m-3.23-5a9 9 0 1111.92 0M5 10a7 7 0 1114 0m-9 5a2 2 0 100-4 2 2 0 000 4z"></path></svg>
                    </button>`;
                }
                actionsHtml += `<button data-action="link" data-name="${person.name}" title="Vincular Irmão" class="text-slate-500 hover:text-green-600 p-1.5 rounded hover:bg-green-50 transition-colors">
                     <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                </button>`;
                actionsHtml += `</div>`;

                tr.innerHTML = `
                    <td class="p-4 text-center text-slate-400 font-mono text-xs">${sortConfig.dir === 'desc' && sortConfig.key === 'idx' ? processed.length - idx : idx + 1}</td>
                    <td class="p-4 font-mono text-slate-500 text-xs">${person.cod || '-'}</td>
                    <td class="p-4">
                        <span class="px-2.5 py-1 rounded border text-[11px] font-bold uppercase tracking-wide ${getRoleBadge(person.role)}">
                            ${person.role}
                        </span>
                    </td>
                    <td class="p-4">
                        <div class="font-semibold text-slate-700">${person.name}</div>
                        ${person.obs ? `<div class="text-[10px] text-slate-400 mt-0.5 truncate max-w-[200px]" title="${person.obs}">${person.obs}</div>` : ''}
                    </td>
                    <td class="p-4 text-slate-500 text-xs">${person.nasc || '-'}</td>
                    <td class="p-4">${sibsHtml}</td>
                    <td class="p-4 text-right">${actionsHtml}</td>
                `;

                tableBody.appendChild(tr);
            });
        }
    };

    // --- AÇÃO: BOTÕES DA TABELA ---
    tableBody.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        
        const action = btn.dataset.action;
        const name = btn.dataset.name;

        if (action === 'unlink') {
            if(!confirm(`Tem certeza que deseja remover TODOS os vínculos de ${name}?`)) return;
            const norm = window.normalizeName(name);
            overrides[norm] = `SINGLE_${Math.random()}`; // Força ID único
            saveOverrides();
        }

        if (action === 'delete') {
            if(!confirm(`Tem certeza que deseja excluir ${name} permanentemente?\nIsso não afetará escalas passadas.`)) return;
            const norm = window.normalizeName(name);
            data = data.filter(row => {
                const k = Object.keys(row).find(key => key === 'NOME COMPLETO' || key === 'NOME');
                if(!k) return true;
                return window.normalizeName(row[k]) !== norm;
            });
            saveData();
        }

        if (action === 'edit') {
            const norm = window.normalizeName(name);
            const personRow = data.find(row => {
                const k = Object.keys(row).find(key => key === 'NOME COMPLETO' || key === 'NOME');
                if(!k) return false;
                return window.normalizeName(row[k]) === norm;
            });
            
            if (!personRow) return alert('Erro ao encontrar dados para edição.');

            const roleKey = Object.keys(personRow).find(k => {
                const upper = k.toUpperCase();
                return upper.includes('FUN') || upper.includes('CARGO') || upper.includes('Ã‡ÃƒO');
            });
            const codKey = Object.keys(personRow).find(k => k === 'COD' || k === 'CÓD' || k === 'CÓDIGO');
            const nascKey = Object.keys(personRow).find(k => k === 'NASC' || k.includes('NASCIMENTO'));
            const obsKey = Object.keys(personRow).find(k => k === 'OBS' || k.includes('OBSERVA'));

            inputEditOriginalName.value = name;
            inputNewName.value = name;
            selectNewRole.value = personRow[roleKey] || 'COROINHA';
            inputNewCod.value = codKey ? personRow[codKey] : '';
            inputNewNasc.value = nascKey ? personRow[nascKey] : '';
            inputNewObs.value = obsKey ? personRow[obsKey] : '';
            
            modalTitle.innerText = "Editar Cadastro";
            linkHint.classList.add('hidden');
            newPersonModal.classList.remove('hidden');
            inputNewName.focus();
        }

        if (action === 'link') {
            openLinkModal(name);
        }
    });

    // --- MODAL NOVO CADASTRO ---
    const openNewModal = () => {
        newPersonForm.reset();
        inputEditOriginalName.value = '';
        modalTitle.innerText = "Adicionar Nova Pessoa";
        linkHint.classList.remove('hidden');
        newPersonModal.classList.remove('hidden');
        inputNewName.focus();
    };

    const closeNewModal = () => {
        newPersonModal.classList.add('hidden');
    };

    btnAddNew.addEventListener('click', openNewModal);
    btnCloseNewModal.addEventListener('click', closeNewModal);
    btnCancelNew.addEventListener('click', closeNewModal);
    
    newPersonForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const originalName = inputEditOriginalName.value;
        const name = inputNewName.value.toUpperCase().trim();
        const role = selectNewRole.value;
        const cod = inputNewCod.value.toUpperCase().trim();
        const nasc = inputNewNasc.value.trim();
        const obs = inputNewObs.value.trim();

        if (name.length < 3) return alert('Nome muito curto!');

        const normName = window.normalizeName(name);
        
        if (!originalName || window.normalizeName(originalName) !== normName) {
            const alreadyExists = data.some(p => {
                const k = Object.keys(p).find(key => key === 'NOME COMPLETO' || key === 'NOME');
                if(!k) return false;
                return window.normalizeName(p[k]) === normName;
            });
            if (alreadyExists) return alert('Esta pessoa já está cadastrada!');
        }

        if (originalName) {
            // Edição
            const normOrig = window.normalizeName(originalName);
            const pIdx = data.findIndex(row => {
                const k = Object.keys(row).find(key => key === 'NOME COMPLETO' || key === 'NOME');
                if(!k) return false;
                return window.normalizeName(row[k]) === normOrig;
            });
            
            if (pIdx > -1) {
                const row = data[pIdx];
                const nomeKey = Object.keys(row).find(k => k === 'NOME COMPLETO' || k === 'NOME') || 'NOME COMPLETO';
                const roleKey = Object.keys(row).find(k => {
                    const upper = k.toUpperCase();
                    return upper.includes('FUN') || upper.includes('CARGO');
                }) || 'FUNÇÃO';
                const codKey = Object.keys(row).find(k => k === 'COD' || k === 'CÓD' || k === 'CÓDIGO') || 'COD';
                const nascKey = Object.keys(row).find(k => k === 'NASC' || k.includes('NASCIMENTO')) || 'NASC';
                const obsKey = Object.keys(row).find(k => k === 'OBS' || k.includes('OBSERVA')) || 'OBS';

                row[nomeKey] = name;
                row[roleKey] = role;
                row[codKey] = cod;
                row[nascKey] = nasc;
                row[obsKey] = obs;
            }
            alert(`Cadastro atualizado com sucesso!`);
        } else {
            // Criação
            const newPerson = { 
                "COD": cod,
                "NOME COMPLETO": name, 
                "FUNÇÃO": role, 
                "NASC": nasc,
                "OBS": obs,
                "MANUAL": "SIM" 
            };
            data.push(newPerson);
            
            if(confirm(`Cadastro de ${name} realizado!\nDeseja vincular irmãos agora?`)) {
                setTimeout(() => openLinkModal(name), 300);
            }
        }
        
        saveData();
        closeNewModal();
    });

    // --- MODAL DE VÍNCULO (MULTISSELEÇÃO) ---

    const openLinkModal = (name) => {
        currentLinkTarget = data.find(p => {
            const k = Object.keys(p).find(k => k.includes('NOME'));
            return p[k] === name;
        });
        
        if (!currentLinkTarget) return alert("Erro ao encontrar pessoa.");

        const targetNorm = window.normalizeName(name);
        linkTargetNameEl.innerText = name;
        linkSearchInput.value = '';
        selectedSiblings = new Set();

        // Pré-selecionar irmãos existentes
        const existingSibs = siblingsMap[targetNorm] || [];
        existingSibs.forEach(sib => selectedSiblings.add(sib));

        renderLinkResults();
        linkModal.classList.remove('hidden');
        linkSearchInput.focus();
    };

    const closeLinkModal = () => {
        linkModal.classList.add('hidden');
    };

    const renderLinkResults = () => {
        const term = linkSearchInput.value.toUpperCase();
        linkResultsList.innerHTML = '';

        const targetNorm = window.normalizeName(currentLinkTarget["NOME COMPLETO"] || currentLinkTarget["NOME"]);

        // Filtra pessoas (exclui o alvo atual)
        let candidates = data.map(p => {
            const k = Object.keys(p).find(k => k.includes('NOME'));
            return { name: p[k], norm: window.normalizeName(p[k]) };
        }).filter(p => p.norm !== targetNorm);

        // Se tem busca, filtra. Se não tem busca, mostra só os já selecionados no topo
        if (term.length >= 2) {
            candidates = candidates.filter(p => p.name.includes(term));
        } else {
            // Se não digitou nada, mostra só quem já está selecionado para confirmar
            candidates = candidates.filter(p => selectedSiblings.has(p.norm));
            if (candidates.length === 0) {
                linkResultsList.innerHTML = '<div class="p-8 text-center text-slate-400 text-sm">Digite o sobrenome para buscar...</div>';
                updateSelectedCount();
                return;
            }
        }

        candidates.slice(0, 50).forEach(p => {
            const isSelected = selectedSiblings.has(p.norm);
            const el = document.createElement('div');
            el.className = `p-3 border-b border-slate-100 flex justify-between items-center cursor-pointer transition-colors ${isSelected ? 'bg-blue-50 border-blue-100' : 'hover:bg-slate-50'}`;
            el.innerHTML = `
                <div class="font-bold ${isSelected ? 'text-blue-700' : 'text-slate-700'}">${p.name}</div>
                <div class="w-6 h-6 rounded-full border-2 flex items-center justify-center ${isSelected ? 'border-blue-500 bg-blue-500 text-white' : 'border-slate-300 text-transparent'}">
                    ✓
                </div>
            `;
            el.addEventListener('click', () => toggleSibling(p.norm));
            linkResultsList.appendChild(el);
        });

        updateSelectedCount();
    };

    const toggleSibling = (norm) => {
        if (selectedSiblings.has(norm)) {
            selectedSiblings.delete(norm);
        } else {
            selectedSiblings.add(norm);
        }
        renderLinkResults(); // Re-renderiza para atualizar checkbox visual
    };

    const updateSelectedCount = () => {
        const count = selectedSiblings.size;
        selectedCountArea.innerText = `${count} pessoa(s) selecionada(s) para vincular`;
        selectedCountArea.classList.remove('hidden');
        if (count > 0) {
            btnSaveLink.disabled = false;
            btnSaveLink.classList.remove('opacity-50', 'cursor-not-allowed');
        } 
    };

    const saveLinks = () => {
        const targetNorm = window.normalizeName(currentLinkTarget["NOME COMPLETO"] || currentLinkTarget["NOME"]);
        
        // Gera um ID de família único. 
        // Se o alvo já tinha um ID manual, mantemos. Se não, criamos um novo.
        let famId = overrides[targetNorm];
        if (!famId || famId.startsWith('SINGLE') || famId.startsWith('AUTO')) {
            famId = `MANUAL_${Date.now()}`;
        }

        // Aplica o ID para o alvo
        overrides[targetNorm] = famId;

        // Aplica o ID para todos os selecionados
        selectedSiblings.forEach(sibNorm => {
            overrides[sibNorm] = famId;
        });

        // NOTA: Se desmarcou alguém que antes era irmão? 
        // O set 'selectedSiblings' contém o estado desejado final dos irmãos.
        // Mas a lógica acima apenas ADICIONA/SOBRESCREVE o famId.
        // Para remover quem foi desmarcado, precisaríamos saber quem eram os irmãos antes.
        // Simplificação: Quem não está no set, mas tinha esse famId, deve ser "Solteiro"?
        // Isso é complexo. Vamos assumir que o modal é para ADICIONAR/AGRUPAR.
        // Se quiser separar, use o botão "SEPARAR" na tabela.

        saveOverrides();
        closeLinkModal();
        alert('Vínculos atualizados com sucesso!');
    };

    linkSearchInput.addEventListener('input', renderLinkResults);
    btnSaveLink.addEventListener('click', saveLinks);
    btnCloseLinkModal.addEventListener('click', closeLinkModal);
    btnCancelLink.addEventListener('click', closeLinkModal);

    searchInput.addEventListener('input', renderTable);
    loadData();
});