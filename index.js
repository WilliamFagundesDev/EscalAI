document.addEventListener('DOMContentLoaded', () => {
    // Renderiza Header
    window.renderHeader('index');

    // Elementos DOM
    const statusCad = document.getElementById('status-cadastro');
    const statusResp = document.getElementById('status-respostas');
    const fileCad = document.getElementById('file-cadastro');
    const fileResp = document.getElementById('file-respostas');
    const btnEscala = document.getElementById('btn-go-escala');

    // Estado local
    let stats = { cadastro: 0, respostas: 0 };

    // Função para atualizar UI
    const updateUI = () => {
        const cad = localStorage.getItem('coroinhas_cadastro');
        const resp = localStorage.getItem('coroinhas_respostas');
        
        if (cad) {
            const data = JSON.parse(cad);
            stats.cadastro = data.length;
            statusCad.className = "border-2 border-dashed rounded-xl h-32 flex flex-col items-center justify-center transition-all border-emerald-300 bg-emerald-50";
            statusCad.innerHTML = `<span class="text-emerald-700 font-bold flex items-center gap-2">✓ ${data.length} Carregados</span>`;
        }
        
        if (resp) {
            const data = JSON.parse(resp);
            stats.respostas = data.length;
            statusResp.className = "border-2 border-dashed rounded-xl h-32 flex flex-col items-center justify-center transition-all border-purple-300 bg-purple-50";
            statusResp.innerHTML = `<span class="text-purple-700 font-bold flex items-center gap-2">✓ ${data.length} Carregados</span>`;
        }

        if (stats.respostas > 0) {
            btnEscala.className = "px-6 py-3 font-bold text-white rounded-xl shadow-lg transition-transform hover:scale-105 bg-blue-600";
            btnEscala.style.pointerEvents = "auto";
        }
    };

    // Inicializa
    updateUI();

    // Handlers de Upload
    const handleUpload = async (file, type) => {
        if (!file) return;
        
        // Texto de carregando
        const elStatus = type === 'cadastro' ? statusCad : statusResp;
        elStatus.innerHTML = '<span class="text-slate-500 animate-pulse">Lendo arquivo...</span>';

        try {
            const data = await window.readDataFile(file);
            
            if (data.length > 0) {
                if (type === 'cadastro') {
                    localStorage.setItem('coroinhas_cadastro', JSON.stringify(data));
                    alert(`Cadastro atualizado: ${data.length} registros!\n(Tudo convertido para MAIÚSCULO)`);
                } else {
                    localStorage.setItem('coroinhas_respostas', JSON.stringify(data));
                    alert(`Respostas importadas: ${data.length} registros!\n(Tudo convertido para MAIÚSCULO)`);
                }
                updateUI();
            } else {
                alert("O arquivo parece vazio.");
                updateUI(); // Reseta
            }
        } catch (err) {
            alert("Erro: " + err);
            updateUI();
        }
    };

    fileCad.addEventListener('change', (e) => handleUpload(e.target.files[0], 'cadastro'));
    fileResp.addEventListener('change', (e) => handleUpload(e.target.files[0], 'respostas'));
});