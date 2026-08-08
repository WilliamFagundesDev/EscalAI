document.addEventListener('DOMContentLoaded', () => {
    window.renderHeader('index');

    const statusCad = document.getElementById('status-cadastro');
    const statusResp = document.getElementById('status-respostas');
    const fileCad = document.getElementById('file-cadastro');
    const fileResp = document.getElementById('file-respostas');
    const btnEscala = document.getElementById('btn-go-escala');
    const inputMes = document.getElementById('input-mes-ref');

    // Define o mês atual como padrão no input
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    inputMes.value = currentMonthStr;

    let stats = { cadastro: 0, respostas: 0 };

    // Limpeza Automática (> 6 meses)
    const cleanupOldData = () => {
        const allKeys = Object.keys(localStorage).filter(k => k.startsWith('coroinhas_respostas_'));
        if (allKeys.length <= 6) return;

        // Ordena chaves cronologicamente
        allKeys.sort(); 

        // Remove as mais antigas (sobra as 6 últimas)
        const toDelete = allKeys.slice(0, allKeys.length - 6);
        toDelete.forEach(key => {
            localStorage.removeItem(key);
            console.log('Removido arquivo antigo:', key);
        });
    };

    const updateUI = () => {
        const cad = localStorage.getItem('coroinhas_cadastro');
        const activeMonth = localStorage.getItem('coroinhas_active_month') || inputMes.value;
        const respKey = `coroinhas_respostas_${activeMonth}`;
        const resp = localStorage.getItem(respKey);
        
        // Atualiza input com o mês ativo se existir
        if (localStorage.getItem('coroinhas_active_month')) {
            inputMes.value = localStorage.getItem('coroinhas_active_month');
        }

        if (cad) {
            const data = JSON.parse(cad);
            stats.cadastro = data.length;
            statusCad.className = "border-2 border-dashed rounded-xl h-32 flex flex-col items-center justify-center transition-all border-emerald-300 bg-emerald-50";
            statusCad.innerHTML = `<span class="text-emerald-700 font-bold flex items-center gap-2">✓ ${data.length} Cadastrados</span>`;
        }
        
        if (resp) {
            const data = JSON.parse(resp);
            stats.respostas = data.length;
            statusResp.className = "border-2 border-dashed rounded-xl h-full flex flex-col items-center justify-center transition-all border-purple-300 bg-purple-50";
            statusResp.innerHTML = `
                <div class="text-center">
                    <span class="text-purple-700 font-bold block">✓ ${data.length} Respostas</span>
                    <span class="text-xs text-purple-600 font-medium uppercase mt-1">Ref: ${activeMonth}</span>
                </div>`;
        } else {
            // Reset visual se mudar o mês e não tiver dados
            statusResp.className = "border-2 border-dashed rounded-xl h-full flex flex-col items-center justify-center transition-all border-slate-300 group-hover:bg-slate-50";
            statusResp.innerHTML = '<span class="text-slate-400 font-medium">Clique para selecionar Arquivo</span>';
            stats.respostas = 0;
        }

        if (stats.respostas > 0) {
            btnEscala.className = "px-6 py-3 font-bold text-white rounded-xl shadow-lg transition-transform hover:scale-105 bg-blue-600";
            btnEscala.style.pointerEvents = "auto";
        } else {
            btnEscala.className = "px-6 py-3 font-bold text-white rounded-xl shadow-lg transition-transform hover:scale-105 bg-slate-400 cursor-not-allowed";
            btnEscala.style.pointerEvents = "none";
        }
    };

    // Atualiza UI quando troca o mês manualmente
    inputMes.addEventListener('change', () => {
        // Apenas para verificar se já existe arquivo para este mês visualmente
        localStorage.setItem('coroinhas_active_month', inputMes.value);
        updateUI();
    });

    handleUpload = async (file, type) => {
        if (!file) return;

        if (type === 'respostas' && !inputMes.value) {
            alert("Por favor, selecione o Mês/Ano de referência antes de enviar.");
            fileResp.value = ''; // Limpa input
            return;
        }
        
        const elStatus = type === 'cadastro' ? statusCad : statusResp;
        elStatus.innerHTML = '<span class="text-slate-500 animate-pulse">Lendo arquivo...</span>';

        try {
            const data = await window.readDataFile(file);
            
            if (data.length > 0) {
                if (type === 'cadastro') {
                    localStorage.setItem('coroinhas_cadastro', JSON.stringify(data));
                    alert(`Cadastro atualizado: ${data.length} registros!`);
                } else {
                    const monthKey = inputMes.value;
                    // Salva com a chave do mês
                    localStorage.setItem(`coroinhas_respostas_${monthKey}`, JSON.stringify(data));
                    // Define este como o mês ativo para a tela de escala
                    localStorage.setItem('coroinhas_active_month', monthKey);
                    
                    cleanupOldData();
                    alert(`Respostas de ${monthKey} importadas: ${data.length} registros!`);
                }
                updateUI();
            } else {
                alert("O arquivo parece vazio.");
                updateUI();
            }
        } catch (err) {
            alert("Erro: " + err);
            updateUI();
        }
    };

    const btnClearSystem = document.getElementById('btn-clear-system');
    if (btnClearSystem) {
        btnClearSystem.addEventListener('click', () => {
            const firstConfirm = confirm("ATENÇÃO: Você está prestes a apagar TODOS os dados do sistema (cadastros, respostas, vinculações de irmãos). Tem certeza?");
            if (firstConfirm) {
                const secondConfirm = confirm("ÚLTIMO AVISO! Esta ação é irreversível e o sistema começará totalmente do zero. Deseja realmente continuar?");
                if (secondConfirm) {
                    localStorage.clear();
                    alert("Sistema limpo com sucesso! A página será recarregada.");
                    location.reload();
                }
            }
        });
    }

    fileCad.addEventListener('change', (e) => handleUpload(e.target.files[0], 'cadastro'));
    fileResp.addEventListener('change', (e) => handleUpload(e.target.files[0], 'respostas'));

    updateUI();
});