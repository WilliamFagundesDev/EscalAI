document.addEventListener('DOMContentLoaded', () => {
    window.renderHeader('cadastro');

    let data = [];
    let overrides = {};
    let siblingsMap = {};

    // Elementos
    const tableBody = document.getElementById('table-body');
    const searchInput = document.getElementById('search-input');
    const countBadge = document.getElementById('count-badge');
    const emptyState = document.getElementById('empty-state');

    // Carregar dados
    const loadData = () => {
        const savedCad = localStorage.getItem('coroinhas_cadastro');
        const savedOver = localStorage.getItem('coroinhas_overrides');
        if (savedCad) data = JSON.parse(savedCad);
        if (savedOver) overrides = JSON.parse(savedOver);
        
        siblingsMap = window.calculateSiblings(data, overrides);
        renderTable();
    };

    // Salvar Overrides
    const saveOverrides = () => {
        localStorage.setItem('coroinhas_overrides', JSON.stringify(overrides));
        siblingsMap = window.calculateSiblings(data, overrides);
        renderTable();
    };

    // Helper de Cores (Comparação em Maiúsculo)
    const getRoleBadge = (role) => {
        const r = role ? role.toUpperCase() : ''; 
        
        // CERIMONIÁRIO -> PRETO
        if (r.includes('CERIMONI')) return "bg-gray-900 text-white border-gray-700";
        
        // MIRIM -> AZUL BEBÊ
        if (r.includes('MIRIM')) return "bg-sky-200 text-sky-800 border-sky-300";
        
        // COROINHA -> VERMELHO
        if (r.includes('COROINHA')) return "bg-red-100 text-red-700 border-red-200";
        
        // Padrão
        return "bg-slate-100 text-slate-600 border-slate-200";
    };

    // Renderizar Tabela
    const renderTable = () => {
        const term = searchInput.value.toUpperCase(); // Busca em maiúsculo
        tableBody.innerHTML = '';
        
        // Filtra e processa
        let processed = data.map(row => {
            // Busca nome
            const nomeKey = Object.keys(row).find(k => k.includes('NOME'));
            
            // Busca Função (Lógica reforçada para pegar caracteres bugados)
            const roleKey = Object.keys(row).find(k => {
                const upper = k.toUpperCase();
                // Procura por FUNÇÃO, FUNCAO, ou pedaços comuns, ou os caracteres bugados
                return upper.includes('FUN') || upper.includes('CARGO') || upper.includes('Ã‡ÃƒO');
            });

            const nome = row[nomeKey];
            
            if (window.isInvalidName(nome)) return null;

            return {
                name: nome, // Já está UPPERCASE
                role: row[roleKey] || 'NÃO INF.', // Usa a chave encontrada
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

                // Badges de irmãos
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

                // Botões de ação
                let actionsHtml = `<div class="flex justify-end gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">`;
                
                if (hasSibs) {
                    actionsHtml += `<button data-action="unlink" data-name="${person.name}" class="text-xs font-medium text-red-600 hover:bg-red-50 px-3 py-1.5 rounded border border-red-200 transition-colors">SEPARAR</button>`;
                }
                actionsHtml += `<button data-action="link" data-name="${person.name}" class="text-xs font-medium text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded border border-blue-200 transition-colors">+ IRMÃO</button>`;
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

    // Eventos (Delegation)
    tableBody.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        
        const action = btn.dataset.action;
        const name = btn.dataset.name;

        if (action === 'unlink') {
            if(!confirm(`Tem certeza que deseja remover os vínculos de ${name}?`)) return;
            const norm = window.normalizeName(name);
            overrides[norm] = `SINGLE_${Math.random()}`;
            saveOverrides();
        }

        if (action === 'link') {
            const targetName = prompt(`Digite o nome do irmão(ã) para vincular a ${name}:`);
            if (!targetName) return;

            const p1 = window.normalizeName(name);
            const p2 = window.normalizeName(targetName.toUpperCase()); // Garante input em maiúsculo
            const famId = `MANUAL_${p1}_${p2}`;
            
            overrides[p1] = famId;
            overrides[p2] = famId;
            saveOverrides();
            alert('Vínculo criado!');
        }
    });

    searchInput.addEventListener('input', renderTable);

    // Init
    loadData();
});