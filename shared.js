// --- FUNÇÕES GLOBAIS ---

// Mapa de correção de codificação (UTF-8 interpretado como ISO-8859-1/Windows-1252)
const encodingFixMap = {
    'Ã ': 'à', 'Ã¡': 'á', 'Ã¢': 'â', 'Ã£': 'ã', 'Ã¤': 'ä',
    'Ã': 'Á', 'Ã‚': 'Â', 'Ãƒ': 'Ã', 'Ã„': 'Ä',
    'Ã¨': 'è', 'Ã©': 'é', 'Ãª': 'ê', 'Ã«': 'ë',
    'Ãˆ': 'È', 'Ã‰': 'É', 'ÃŠ': 'Ê', 'Ã‹': 'Ë',
    'Ã¬': 'ì', 'Ã­': 'í', 'Ã®': 'î', 'Ã¯': 'ï',
    'ÃŒ': 'Ì', 'Ã': 'Í', 'ÃŽ': 'Î', 'Ã': 'Ï',
    'Ã²': 'ò', 'Ã³': 'ó', 'Ã´': 'ô', 'Ãµ': 'õ', 'Ã¶': 'ö',
    'Ã’': 'Ò', 'Ã“': 'Ó', 'Ã”': 'Ô', 'Ã•': 'Õ', 'Ã–': 'Ö',
    'Ã¹': 'ù', 'Ãº': 'ú', 'Ã»': 'û', 'Ã¼': 'ü',
    'Ã™': 'Ù', 'Ãš': 'Ú', 'Ã›': 'Û', 'Ãœ': 'Ü',
    'Ã§': 'ç', 'Ã‡': 'Ç', 'Ã±': 'ñ', 'Ã‘': 'Ñ',
    'Âº': 'º', 'Â°': '°', 'Âª': 'ª'
};

// Função poderosa para corrigir texto bugado
window.fixEncoding = (text) => {
    if (typeof text !== 'string') return text;
    let fixed = text;
    // Tenta substituir padrões conhecidos
    Object.keys(encodingFixMap).forEach(key => {
        fixed = fixed.split(key).join(encodingFixMap[key]);
    });
    return fixed;
};

// Normaliza nomes (remove acentos, espaços) - Agora assume que já vem em MAIÚSCULO
window.normalizeName = (name) => {
    if (!name) return '';
    // Garante correção antes de normalizar
    const cleanName = window.fixEncoding(name);
    return cleanName.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
};

// Verifica nomes inválidos (tamanhos de camisa, etc)
window.isInvalidName = (name) => {
    if (!name) return true;
    if (name.trim().length < 2) return true;
    const n = window.fixEncoding(name).toUpperCase();
    
    // Filtra padrões de camisa e respostas negativas
    if (n.match(/\bC\s*\d+/)) return true; 
    if (n.match(/\bL\s*\d+/)) return true; 
    if (n.match(/^\d+\s*ANOS/)) return true;
    if (n.includes('NÃO POSSO') || n.includes('NAO POSSO')) return true;
    
    return false;
};

// --- LEITOR DE ARQUIVOS (EXCEL & CSV) ---
window.readDataFile = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheetName = workbook.SheetNames[0];
                const worksheet = workbook.Sheets[firstSheetName];
                const json = XLSX.utils.sheet_to_json(worksheet, { defval: "", raw: false });
                
                // PROCESSAMENTO: CONVERTER TUDO PARA MAIÚSCULO E CORRIGIR ENCODING
                const processedJson = json.map(row => {
                    const newRow = {};
                    for (const key in row) {
                        const fixedKey = window.fixEncoding(key).trim().toUpperCase();
                        let val = row[key];
                        if (typeof val === 'string') {
                            val = window.fixEncoding(val).trim().toUpperCase();
                        }
                        newRow[fixedKey] = val;
                    }
                    return newRow;
                });

                resolve(processedJson);
            } catch (err) {
                console.error(err);
                reject("Erro ao ler arquivo. Verifique se é um Excel ou CSV válido.");
            }
        };
        
        reader.onerror = (err) => reject(err);
        reader.readAsArrayBuffer(file);
    });
};

// Lógica de Irmãos
window.calculateSiblings = (cadastroData, overrides) => {
    const families = {};
    
    cadastroData.forEach((person) => {
        const nomeKey = Object.keys(person).find(k => k.includes('NOME COMPLETO') || k === 'NOME');
        const paiKey = Object.keys(person).find(k => k.includes('PAI'));
        const maeKey = Object.keys(person).find(k => k.includes('MAE') || k.includes('MÃE'));
        const irmaoKey = Object.keys(person).find(k => k === 'NOME DO IRMÃO' || k === 'NOME DO IRMAO' || (k.includes('IRM') && k.length > 5));

        if (!nomeKey) return;
        const rawName = person[nomeKey];
        if (window.isInvalidName(rawName)) return;

        const nomeNorm = window.normalizeName(rawName);

        if (overrides && overrides[nomeNorm]) {
            const famId = overrides[nomeNorm];
            if (!families[famId]) families[famId] = [];
            families[famId].push(nomeNorm);
            return;
        }

        const pai = paiKey ? window.normalizeName(person[paiKey]) : '';
        const mae = maeKey ? window.normalizeName(person[maeKey]) : '';
        const irmaoRaw = irmaoKey ? window.normalizeName(person[irmaoKey]) : '';
        
        let hasFamily = false;

        if ((pai && pai.length > 3) || (mae && mae.length > 3)) {
            const autoFamId = `AUTO|${pai}|${mae}`;
            if (!families[autoFamId]) families[autoFamId] = [];
            families[autoFamId].push(nomeNorm);
            hasFamily = true;
        } 
        
        if (irmaoRaw && irmaoRaw.length > 3 && irmaoRaw !== 'SIM' && irmaoRaw !== 'NAO' && irmaoRaw !== 'NÃO' && irmaoRaw !== '-') {
            // Se houver mais de um irmão separado por virgula, ou "E"
            const irmaosList = irmaoRaw.split(/,|\bE\b/).map(i => i.trim()).filter(i => i.length > 3);
            irmaosList.forEach(irmao => {
                const sortedNames = [nomeNorm, irmao].sort();
                const autoFamId = `AUTO_SIB|${sortedNames[0]}`;
                if (!families[autoFamId]) families[autoFamId] = [];
                families[autoFamId].push(nomeNorm);
                families[autoFamId].push(irmao);
            });
            hasFamily = true;
        }

        if (!hasFamily) {
            const singleId = `SINGLE|${nomeNorm}`;
            families[singleId] = [nomeNorm];
        }
    });

    const sibs = {};
    Object.values(families).forEach(famMembers => {
        const uniqueMembers = [...new Set(famMembers)];
        uniqueMembers.forEach(member => {
            if (!sibs[member]) sibs[member] = new Set();
            uniqueMembers.filter(m => m !== member).forEach(m => sibs[member].add(m));
        });
    });
    
    const resultSibs = {};
    Object.keys(sibs).forEach(k => {
        resultSibs[k] = Array.from(sibs[k]);
    });
    return resultSibs;
};

// Renderiza o Cabeçalho
window.renderHeader = (activeId) => {
    const menuItems = [
        { id: 'index', label: 'Início & Upload', link: 'index.html' },
        { id: 'cadastro', label: 'Gestão de Cadastro', link: 'cadastro.html' },
        { id: 'escala', label: 'Gerar Escala', link: 'escala.html' }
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

// --- ESCALA HELPERS GLOBAIS ---
window.parseEventDateValue = (evtName) => {
    const match = evtName.match(/(\d{2})\/(\d{2})/);
    if (match) {
        const day = parseInt(match[1], 10);
        const month = parseInt(match[2], 10);
        return month * 100 + day; 
    }
    return 9999; 
};

window.getSlotCategory = (slotName) => {
    if (!slotName) return 'MAIN';
    const s = slotName.toUpperCase();
    if (s.includes('APARECIDA')) return 'APARECIDA';
    if (s.includes('SÃO JOSÉ') || s.includes('SAO JOSE') || s.includes('OPERÁRIO') || s.includes('OPERARIO')) return 'SAO_JOSE';
    if (s.includes('CAPELA')) return 'OUTRAS_CAPELAS';
    return 'MAIN';
};

window.isCapelaSlot = (slotName) => {
    return window.getSlotCategory(slotName) !== 'MAIN';
};

window.findBestNameMatch = (responseName, cadastroNames) => {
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

window.deepFixEncoding = (data) => {
    if (Array.isArray(data)) return data.map(item => window.deepFixEncoding(item));
    else if (typeof data === 'object' && data !== null) {
        const newObj = {};
        Object.keys(data).forEach(key => {
            const fixedKey = window.fixEncoding(key);
            newObj[fixedKey] = window.deepFixEncoding(data[key]);
        });
        return newObj;
    } else if (typeof data === 'string') return window.fixEncoding(data);
    return data;
};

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