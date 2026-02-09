// --- FUNÇÕES GLOBAIS ---

// Normaliza nomes (remove acentos, espaços) - Agora assume que já vem em MAIÚSCULO
window.normalizeName = (name) => {
    if (!name) return '';
    return name.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
};

// Verifica nomes inválidos (tamanhos de camisa, etc)
window.isInvalidName = (name) => {
    if (!name) return true;
    if (name.trim().length < 2) return true;
    // Filtra padrões de camisa (Agora verifica em MAIÚSCULO)
    if (name.match(/\bC\s*\d+/)) return true; // ex: C 72
    if (name.match(/\bL\s*\d+/)) return true; // ex: L 55
    if (name.match(/^\d+\s*ANOS/)) return true;
    return false;
};

// --- LEITOR DE ARQUIVOS (EXCEL & CSV) ---
window.readDataFile = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                // Lê o arquivo usando a biblioteca XLSX
                const workbook = XLSX.read(data, { type: 'array' });
                
                // Pega a primeira aba
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                
                // Converte para JSON
                const json = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
                
                // PROCESSAMENTO: CONVERTER TUDO PARA MAIÚSCULO
                const upperCaseJson = json.map(row => {
                    const newRow = {};
                    for (const key in row) {
                        // Chave em Maiúsculo
                        const upperKey = key.trim().toUpperCase();
                        let val = row[key];
                        
                        // Valor em Maiúsculo (se for texto)
                        if (typeof val === 'string') {
                            val = val.trim().toUpperCase();
                        }
                        newRow[upperKey] = val;
                    }
                    return newRow;
                });

                resolve(upperCaseJson);
            } catch (err) {
                console.error(err);
                reject("Erro ao ler arquivo. Verifique se é um Excel ou CSV válido.");
            }
        };
        
        reader.onerror = (err) => reject(err);
        reader.readAsArrayBuffer(file);
    });
};

// Lógica de Irmãos (Adaptada para Maiúsculas)
window.calculateSiblings = (cadastroData, overrides) => {
    const families = {};
    
    cadastroData.forEach((person) => {
        // Busca chaves comuns (agora tudo em maiúsculo)
        const nomeKey = Object.keys(person).find(k => k.includes('NOME COMPLETO') || k === 'NOME');
        const paiKey = Object.keys(person).find(k => k.includes('PAI'));
        const maeKey = Object.keys(person).find(k => k.includes('MAE') || k.includes('MÃE'));

        const rawName = person[nomeKey];
        if (window.isInvalidName(rawName)) return;

        const nomeNorm = window.normalizeName(rawName); // Já está uppercase

        if (overrides && overrides[nomeNorm]) {
            const famId = overrides[nomeNorm];
            if (!families[famId]) families[famId] = [];
            families[famId].push(nomeNorm);
            return;
        }

        const pai = paiKey ? window.normalizeName(person[paiKey]) : '';
        const mae = maeKey ? window.normalizeName(person[maeKey]) : '';

        if (pai || mae) {
            const autoFamId = `AUTO|${pai}|${mae}`;
            if (!families[autoFamId]) families[autoFamId] = [];
            families[autoFamId].push(nomeNorm);
        } else {
            const singleId = `SINGLE|${nomeNorm}`;
            families[singleId] = [nomeNorm];
        }
    });

    const sibs = {};
    Object.values(families).forEach(famMembers => {
        famMembers.forEach(member => {
            sibs[member] = famMembers.filter(m => m !== member);
        });
    });
    return sibs;
};

// Renderiza o Cabeçalho
window.renderHeader = (activeId) => {
    const menuItems = [
        { id: 'index', label: '1. Início & Upload', link: 'index.html' },
        { id: 'cadastro', label: '2. Gestão de Cadastro', link: 'cadastro.html' },
        { id: 'escala', label: '3. Gerar Escala', link: 'escala.html' }
    ];

    const navHtml = menuItems.map(item => `
        <a href="${item.link}" 
           class="px-4 py-2 rounded-lg text-sm font-medium transition-all border border-transparent 
           ${activeId === item.id ? 'bg-blue-50 text-blue-700 border-blue-100 shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}">
           ${item.label}
        </a>
    `).join('');

    const headerHtml = `
        <div class="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
            <div class="flex items-center gap-3">
                <div class="bg-gradient-to-br from-blue-600 to-indigo-700 text-white p-2 rounded-lg shadow-md">
                    <span class="font-bold">EC</span>
                </div>
                <div>
                    <h1 class="font-bold text-lg text-slate-800 leading-tight">Escala Pastoral</h1>
                    <p class="text-[10px] text-slate-500 font-medium">Sistema de Gestão</p>
                </div>
            </div>
            <nav class="flex gap-1">${navHtml}</nav>
        </div>
    `;

    const headerEl = document.createElement('header');
    headerEl.className = "bg-white border-b border-slate-200 mb-8 no-print";
    headerEl.innerHTML = headerHtml;
    document.body.prepend(headerEl);
};