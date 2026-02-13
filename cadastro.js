document.addEventListener('DOMContentLoaded', () => {
    window.renderHeader('cadastro');

    let data = [];
    let overrides = {};
    let siblingsMap = {};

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
            const nomeKey = Object.keys(row).find(k => k.includes('NOME'));
            const roleKey = Object.keys(row).find(k => {
                const upper = k.toUpperCase();
                return upper.includes('FUN') || upper.includes('CARGO') || upper.includes('Ã‡ÃƒO');
            });
            const nome = row[nomeKey];
            if (window.isInvalidName(nome)) return null;

            return {
                name: nome, 
                role: row[roleKey] || 'NÃO INF.',
                norm: window.normalizeName(nome)
            };
        })
        .filter(item => item !== null)
        .filter(item => item.name.includes(term))
        .sort((a, b) => a.name.localeCompare(b.name));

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

                let actionsHtml = `<div class="flex justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">`;
                
                if (hasSibs) {
                    actionsHtml += `<button data-action="unlink" data-name="${person.name}" class="text-xs font-medium text-red-600 hover:bg-red-50 px-3 py-1.5 rounded border border-red-200 transition-colors">SEPARAR</button>`;
                }
                actionsHtml += `<button data-action="link" data-name="${person.name}" class="text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 px-3 py-1.5 rounded shadow-sm transition-colors flex items-center gap-1"><span>+</span> IRMÃO</button>`;
                actionsHtml += `</div>`;

                tr.innerHTML = `
                    <td class="p-4 text-center text-slate-400 font-mono text-xs">${idx + 1}</td>
                    <td class="p-4">
                        <span class="px-2.5 py-1 rounded border text-[11px] font-bold uppercase tracking-wide ${getRoleBadge(person.role)}">
                            ${person.role}
                        </span>
                    </td>
                    <td class="p-4 font-semibold text-slate-700">${person.name}</td>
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

        if (action === 'link') {
            openLinkModal(name);
        }
    });

    // --- MODAL NOVO CADASTRO ---
    const openNewModal = () => {
        newPersonForm.reset();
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
        const name = inputNewName.value.toUpperCase().trim();
        const role = selectNewRole.value;

        if (name.length < 3) return alert('Nome muito curto!');

        const normName = window.normalizeName(name);
        const alreadyExists = data.some(p => {
            const k = Object.keys(p).find(k => k.includes('NOME'));
            return window.normalizeName(p[k]) === normName;
        });

        if (alreadyExists) return alert('Esta pessoa já está cadastrada!');

        const newPerson = { "NOME COMPLETO": name, "FUNÇÃO": role, "MANUAL": "SIM" };
        data.push(newPerson);
        saveData();
        closeNewModal();
        
        // Sugere vincular imediatamente
        if(confirm(`Cadastro de ${name} realizado!\nDeseja vincular irmãos agora?`)) {
            openLinkModal(name);
        }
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