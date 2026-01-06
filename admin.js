import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'

// CONFIGURAÇÕES INICIAIS E VARIÁVEIS DE ESTADO

const SUPABASE_URL = "SUA_URL_DO_SUPABASE";
const SUPABASE_KEY = "SUA_KEY_ANONIMA";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// --- VARIÁVEIS GLOBAIS ---
let produtosCache = [];
let arquivosNovoProduto = [];
let idProdutoEmEdicao = null;
let imagensAtuais = [];
let novosArquivosEdicao = [];
let configCache = null; 

// ======================================================
//      SISTEMA DE AUTENTICAÇÃO
// ======================================================

// Monitora se o usuário está logado ou não
supabase.auth.onAuthStateChange((event, session) => {
    if (session) {
        // USUÁRIO LOGADO
        console.log("Usuário logado:", session.user.email);
        document.getElementById('tela-login').style.display = 'none';
        document.getElementById('painel-admin').style.display = 'block';
        
        carregarProdutosAdmin();
        carregarConfiguracoes();
    } else {
        // USUÁRIO DESLOGADO
        console.log("Usuário não logado.");
        
        // --- CORREÇÃO AQUI: Mudado de 'flex' para 'block' para arrumar o layout ---
        document.getElementById('tela-login').style.display = 'block'; 
        // --------------------------------------------------------------------------
        
        document.getElementById('painel-admin').style.display = 'none';
    }
});

// Função de Login
window.fazerLogin = async function() {
    const emailInput = document.getElementById('login-usuario').value; 
    const senhaInput = document.getElementById('login-senha').value;
    const btnEntrar = document.querySelector('.btn-entrar');

    if(!emailInput || !senhaInput) {
        alert("Preencha e-mail e senha!");
        return;
    }

    btnEntrar.innerText = "Entrando...";
    btnEntrar.disabled = true;

    const { data, error } = await supabase.auth.signInWithPassword({
        email: emailInput,
        password: senhaInput,
    });

    if (error) {
        alert("Erro no login: " + error.message);
        btnEntrar.innerText = "ENTRAR";
        btnEntrar.disabled = false;
    } else {
        btnEntrar.innerText = "ENTRAR";
        btnEntrar.disabled = false;
    }
}

// Função de Logout (Acionada pelo botão novo no HTML)
window.fazerLogout = async function() {
    const { error } = await supabase.auth.signOut();
    if (error) console.error("Erro ao sair:", error);
}

// ======================================================
//      CARREGAMENTO DE DADOS
// ======================================================

async function carregarProdutosAdmin() {
    console.log("Carregando painel admin...");
    
    const listaNormal = document.querySelector('#secao-padrao .grade-itens');
    const listaPromo = document.querySelector('#promocao .grade-itens');
    
    if(listaNormal) listaNormal.innerHTML = "<p>Carregando...</p>";
    if(listaPromo) listaPromo.innerHTML = "<p>Carregando...</p>";

    const { data: produtos, error } = await supabase
        .from('produtos')
        .select('*')
        .order('id', { ascending: false });

    if (error) {
        console.error("Erro:", error);
        if(listaNormal) listaNormal.innerHTML = "<p>Erro ao carregar.</p>";
        return;
    }

    produtosCache = produtos;
    if(listaNormal) listaNormal.innerHTML = "";
    if(listaPromo) listaPromo.innerHTML = "";

    produtos.forEach(item => {
        const precoFormatado = parseFloat(item.preco).toLocaleString('pt-BR', {minimumFractionDigits: 2});
        const capa = item.imagens && item.imagens.length > 0 ? item.imagens[0] : 'https://placehold.co/150';
        
        const isChecked = item.disponivel ? 'checked' : '';
        const textoStatus = item.disponivel ? 'Disponível' : 'Indisponível';
        const corStatus = item.disponivel ? 'disponivel' : 'indisponivel';

        const cardHTML = `
            <div class="card-produto">
                <div>
                    <img src="${capa}" class="imagem">
                </div>
                
                <div class="info">
                    <span class="titulo">${item.nome}</span>
                    <span class="preco">R$ ${precoFormatado}</span>
                    <span id="status-texto-${item.id}" class="status-texto ${corStatus}">${textoStatus}</span>
                </div> 

                <div class="acoes-card">
                    <label class="switch">
                        <input type="checkbox" ${isChecked} onchange="window.alterarDisponibilidade(${item.id}, this)">
                        <span class="slider round"></span>
                    </label>

                    <button class="btn-editar" onclick="window.prepararEdicao(${item.id})">&#9998;</button>
                </div>
            </div>
        `;

        if(item.categoria === 'promo') {
            if(listaPromo) listaPromo.innerHTML += cardHTML;
        } else {
            if(listaNormal) listaNormal.innerHTML += cardHTML;
        }
    });
}

async function carregarConfiguracoes() {
    const { data: config, error } = await supabase
        .from('configuracoes')
        .select('*')
        .single();
    
    if(config) configCache = config;
    if(error) console.error("Erro config:", error);
}

// ======================================================
//      FUNCIONALIDADES
// ======================================================

window.alterarDisponibilidade = async function(id, checkboxElemento) {
    const novoStatus = checkboxElemento.checked;
    const spanTexto = document.getElementById(`status-texto-${id}`);

    if(novoStatus) {
        spanTexto.innerText = "Disponível";
        spanTexto.classList.remove('indisponivel');
        spanTexto.classList.add('disponivel');
    } else {
        spanTexto.innerText = "Indisponível";
        spanTexto.classList.remove('disponivel');
        spanTexto.classList.add('indisponivel');
    }

    const { error } = await supabase
        .from('produtos')
        .update({ disponivel: novoStatus })
        .eq('id', id);

    if (error) {
        alert("Erro! Você precisa estar logado.");
        checkboxElemento.checked = !novoStatus;
    }
}

window.prepararEdicao = function(id){
    const produto = produtosCache.find(p => p.id === id);
    if(!produto) return;

    idProdutoEmEdicao = id;
    document.getElementById('edit-nome').value = produto.nome;
    document.getElementById('edit-valor').value = produto.preco;
    document.getElementById('edit-desc').value = produto.descricao || "";
    document.getElementById('edit-passo').value = produto.passo || 1;

    const radios = document.getElementsByName('edit-categoria');
    radios.forEach(r => {
        if(r.value === produto.categoria) r.checked = true;
    });

    imagensAtuais = produto.imagens || []; 
    novosArquivosEdicao = []; 
    document.getElementById('edit-input-fotos').value = ""; 
    atualizarGaleriaEdicao(); 
    document.getElementById('modal-editar').style.display = 'flex';
}

window.abrirConfiguracoes = function() {
    if(configCache) {
        document.getElementById('conf-whatsapp').value = configCache.whatsapp || "";
    }
    document.getElementById('modal-config').style.display = 'flex';
}
window.fecharConfiguracoes = function() { document.getElementById('modal-config').style.display = 'none'; }
window.abrirAdicionarProduto = function() { document.getElementById('modal-adicionar').style.display = 'flex'; }
window.fecharModalAdicionar = function() { document.getElementById('modal-adicionar').style.display = 'none'; }
window.fecharModalEditar = function() { document.getElementById('modal-editar').style.display = 'none'; }

// --- GALERIA E UPLOAD ---
window.adicionarFotosGaleria = function(input, modo){
    if(input.files && input.files.length > 0){
        const novosArquivos = Array.from(input.files);
        if(modo === 'novo'){
            arquivosNovoProduto = arquivosNovoProduto.concat(novosArquivos);
            atualizarPreview('novo');
        } else if (modo === 'edit') {
            novosArquivosEdicao = novosArquivosEdicao.concat(novosArquivos);
            atualizarGaleriaEdicao();
        }
    }
}

function atualizarPreview(modo){
    const idContainer = `${modo}-preview-galeria`;
    const container = document.getElementById(idContainer);
    if (!container) return; 
    container.innerHTML = ""; 
    const listaArquivos = (modo === 'novo') ? arquivosNovoProduto : []; 
    listaArquivos.forEach((arquivo, index) => {
        const div = criarMiniatura(URL.createObjectURL(arquivo), false); 
        div.querySelector('.btn-remove').onclick = function() {
            if(modo === 'novo') { arquivosNovoProduto.splice(index, 1); atualizarPreview('novo'); }
        };
        container.appendChild(div);
    });
}

function atualizarGaleriaEdicao() {
    const container = document.getElementById('edit-preview-galeria');
    if (!container) return;
    container.innerHTML = "";
    imagensAtuais.forEach((url, index) => {
        const div = criarMiniatura(url, true); 
        div.querySelector('.btn-remove').onclick = function() { imagensAtuais.splice(index, 1); atualizarGaleriaEdicao(); };
        container.appendChild(div);
    });
    novosArquivosEdicao.forEach((arquivo, index) => {
        const urlTemp = URL.createObjectURL(arquivo);
        const div = criarMiniatura(urlTemp, false); 
        div.querySelector('.btn-remove').onclick = function() { novosArquivosEdicao.splice(index, 1); atualizarGaleriaEdicao(); };
        container.appendChild(div);
    });
}

function criarMiniatura(src, isUrl) {
    const div = document.createElement('div');
    div.className = 'miniatura-foto';
    div.style.position = 'relative'; div.style.display = 'inline-block'; div.style.margin = '5px';
    const img = document.createElement('img');
    img.src = src;
    img.style.width = '60px'; img.style.height = '60px'; img.style.objectFit = 'cover'; img.style.borderRadius = '5px';
    if(!isUrl) img.style.border = '2px solid #28a745'; 
    const btnX = document.createElement('span');
    btnX.className = 'btn-remove'; btnX.innerHTML = '&times;';
    btnX.style.position = 'absolute'; btnX.style.top = '-5px'; btnX.style.right = '-5px';
    btnX.style.background = 'red'; btnX.style.color = 'white'; btnX.style.borderRadius = '50%';
    btnX.style.width = '18px'; btnX.style.height = '18px'; btnX.style.cursor = 'pointer';
    btnX.style.display = 'flex'; btnX.style.justifyContent = 'center'; btnX.style.alignItems = 'center';
    div.appendChild(img); div.appendChild(btnX);
    return div;
}

async function uploadImagemSupabase(arquivo) {
    const nomeArquivo = `${Date.now()}_${arquivo.name.replace(/\s/g, '-')}`;
    const { data, error } = await supabase.storage.from('picture').upload(nomeArquivo, arquivo);
    if (error) { console.error("Erro upload:", error); throw error; }
    const { data: urlData } = supabase.storage.from('picture').getPublicUrl(nomeArquivo);
    return urlData.publicUrl;
}

// --- SALVAR ---
window.salvarNovoProduto = async function() {
    const btnSalvar = document.querySelector('.btn-salvar-modal');
    btnSalvar.innerText = "Salvando..."; btnSalvar.disabled = true;
    try {
        const nome = document.getElementById('novo-nome').value;
        const valorStr = document.getElementById('novo-valor').value;
        const desc = document.getElementById('novo-desc').value;
        const passo = document.getElementById('novo-passo').value;
        const radioMenu = document.querySelector('input[name="novo-categoria"][value="menu"]');
        const categoria = radioMenu.checked ? 'menu' : 'promo';

        if(!nome || !valorStr) throw new Error("Campos vazios");
        const preco = parseFloat(valorStr.replace(',', '.'));

        let urlsImagens = [];
        if (arquivosNovoProduto.length > 0) {
            urlsImagens = await Promise.all(arquivosNovoProduto.map(arquivo => uploadImagemSupabase(arquivo)));
        }

        const { error } = await supabase.from('produtos').insert([{
            nome: nome, preco: preco, descricao: desc, passo: parseInt(passo), categoria: categoria, imagens: urlsImagens, disponivel: true
        }]);

        if (error) throw error;
        alert("Produto cadastrado!");
        document.getElementById('novo-nome').value = "";
        document.getElementById('novo-valor').value = "";
        document.getElementById('novo-desc').value = "";
        document.getElementById('novo-preview-galeria').innerHTML = "";
        arquivosNovoProduto = []; 
        window.fecharModalAdicionar();
        carregarProdutosAdmin(); 
    } catch (erro) {
        console.error(erro);
        alert("Erro ao salvar: " + erro.message);
    } finally {
        btnSalvar.innerText = "Cadastrar Produto"; btnSalvar.disabled = false;
    }
}

window.salvarEdicao = async function() {
    if(!idProdutoEmEdicao) return;
    const btnSalvar = document.querySelector('#modal-editar .btn-salvar-modal');
    btnSalvar.innerText = "Salvando..."; btnSalvar.disabled = true;
    try {
        const nome = document.getElementById('edit-nome').value;
        const valorStr = document.getElementById('edit-valor').value;
        const desc = document.getElementById('edit-desc').value;
        const passo = document.getElementById('edit-passo').value;
        const radioMenu = document.querySelector('input[name="edit-categoria"][value="menu"]');
        const categoria = radioMenu.checked ? 'menu' : 'promo';

        let precoFinal = parseFloat(valorStr.toString().replace(',', '.'));
        if(isNaN(precoFinal)) throw new Error("Preço inválido");

        let urlsNovas = [];
        if (novosArquivosEdicao.length > 0) {
            urlsNovas = await Promise.all(novosArquivosEdicao.map(arquivo => uploadImagemSupabase(arquivo)));
        }
        const imagensFinais = imagensAtuais.concat(urlsNovas);

        const { error } = await supabase.from('produtos').update({
            nome: nome, preco: precoFinal, descricao: desc, passo: parseInt(passo), categoria: categoria, imagens: imagensFinais
        }).eq('id', idProdutoEmEdicao);

        if (error) throw error;
        alert("Produto atualizado!");
        window.fecharModalEditar();
        carregarProdutosAdmin();
    } catch (erro) {
        console.error(erro);
        alert("Erro ao editar: " + erro.message);
    } finally {
        btnSalvar.innerText = "Confirmar"; btnSalvar.disabled = false;
    }
}

window.excluirProduto = async function() {
    if(!idProdutoEmEdicao) return;
    const confirmacao = confirm("Excluir este produto?");
    if(confirmacao) {
        const { error } = await supabase.from('produtos').delete().eq('id', idProdutoEmEdicao);
        if (error) alert("Erro ao excluir: " + error.message);
        else { alert("Produto excluído!"); window.fecharModalEditar(); carregarProdutosAdmin(); }
    }
}

window.salvarConfiguracoes = async function() {
    if(!configCache) return;
    const btnSalvar = document.querySelector('#modal-config .btn-salvar-modal');
    btnSalvar.innerText = "Salvando..."; btnSalvar.disabled = true;

    const novoZap = document.getElementById('conf-whatsapp').value;
    
    const { error } = await supabase
        .from('configuracoes')
        .update({ whatsapp: novoZap })
        .eq('id', configCache.id);

    if (error) {
        alert("Erro ao salvar: " + error.message);
    } else {
        alert("WhatsApp atualizado!");
        configCache.whatsapp = novoZap;
        window.fecharConfiguracoes();
    }
    btnSalvar.innerText = "Salvar alterações"; btnSalvar.disabled = false;
}