import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'

// CONFIGURAÇÕES INICIAIS E VARIÁVEIS GLOBAIS

const SUPABASE_URL = "SUA_URL_DO_SUPABASE_AQUI";
const SUPABASE_KEY = "SUA_CHAVE_ANONIMA_AQUI";
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Estado da aplicação
let carrinho = {};
let produtosCache = [];
let slideIndex = 0;
let produtoModalId = null;
let numeroWhatsAppLoja = ""; 


//INTEGRAÇÃO COM O BANCO DE DADOS

// Busca o número do Zap salvo no painel admin
async function buscarConfiguracoes() {
    const { data: config, error } = await supabase
        .from('configuracoes')
        .select('whatsapp')
        .single();

    if (error || !config) {
        console.error("Erro ao buscar WhatsApp:", error);
        return;
    }

    numeroWhatsAppLoja = config.whatsapp;
    console.log("Número do WhatsApp carregado:", numeroWhatsAppLoja);
}

// Busca os produtos e desenha na tela
async function carregarCardapio() {
    console.log("buscando produtos...");
    const divPromo = document.getElementById('container-promo');
    const divMenu = document.getElementById('container-menu');
    const sessaoPromo = document.getElementById('promocao');

    const { data: produtos, error } = await supabase
        .from('produtos')
        .select('*')
        .eq('disponivel', true)
        .order('nome');

    if (error) {
        console.error('erro:', error);
        divMenu.innerHTML = "<p style='text-align:center'>Erro ao carregar cardápio.</p>";
        return;
    }
    
    produtosCache = produtos;
    divPromo.innerHTML = "";
    divMenu.innerHTML = "";
    let temPromo = false;

    produtos.forEach(item => {
        const passo = item.passo || 1;
        let precoNum = parseFloat(item.preco);
        let precoFormatado = precoNum.toLocaleString('pt-BR', {minimumFractionDigits: 2});

        const listaImagens = item.imagens || [];
        const capa = listaImagens.length > 0 ? listaImagens[0] : 'https://placehold.co/150?text=Sem+Foto';

        // ATUALIZADO: Agora usa <input> em vez de <span>
        const cardHTML = `
            <div class="card-produto">
                <div onclick="window.abrirModal(${item.id})">
                    <img src="${capa}" class="imagem">
                </div>
                
                <div class="info" onclick="window.abrirModal(${item.id})">
                    <span class="titulo">${item.nome}</span>
                    <span class="preco">R$ ${precoFormatado}</span>
                </div> 

                <div class="quantidade_itens">
                    <button class="botao_qtd menos" onclick="window.alterarQtd(${item.id}, -${passo})">–</button>
                    
                    <input type="number" 
                           class="input-qtd" 
                           id="qtd-${item.id}" 
                           value="0" 
                           min="0"
                           onchange="window.alterarQtdManual(${item.id}, this.value)">

                    <button class="botao_qtd mais" onclick="window.alterarQtd(${item.id}, ${passo})">+</button>
                </div>
            </div>
        `; 

        if(item.categoria === 'promo'){
            divPromo.innerHTML += cardHTML; 
            temPromo = true;
        }else{
            divMenu.innerHTML += cardHTML;
        } 
    });

    if (temPromo) {
        sessaoPromo.style.display = "block";
    }else{
        sessaoPromo.style.display = "none";
    }
}

// LÓGICA DO CARRINHO DE COMPRAS E DIGITAÇÃO MANUAL

// NOVA FUNÇÃO: Quando o usuário digita no input do cardápio
window.alterarQtdManual = function(idProduto, valorInput) {
    let novaQtd = parseInt(valorInput);

    // Validação: se não for número ou for negativo, zera
    if (isNaN(novaQtd) || novaQtd < 0) {
        novaQtd = 0;
    }

    carrinho[idProduto] = novaQtd;

    // Garante que o input do cardápio mostre o valor corrigido (caso tenha digitado letra)
    const inputQtd = document.getElementById(`qtd-${idProduto}`);
    if (inputQtd) {
        inputQtd.value = novaQtd;
    }

    // Se o modal desse produto estiver aberto, atualiza o input dele também
    if (produtoModalId === idProduto) {
        const inputModal = document.getElementById('qtd-modal');
        if (inputModal) inputModal.value = novaQtd;
    }

    calcularTotal();
}

// NOVA FUNÇÃO: Quando o usuário digita no input de dentro do Modal
window.inputManualModal = function(valorInput) {
    if (produtoModalId) {
        window.alterarQtdManual(produtoModalId, valorInput);
    }
}

// ATUALIZADO: Função dos botões + e -
window.alterarQtd = function(idProduto, mudanca){
    if(!carrinho[idProduto]){
        carrinho[idProduto] = 0;
    }

    carrinho[idProduto] += mudanca;

    if(carrinho[idProduto] < 0){
        carrinho[idProduto] = 0;
    }

    // Atualiza o input do Cardápio
    const inputQtd = document.getElementById(`qtd-${idProduto}`)
    if(inputQtd){
        inputQtd.value = carrinho[idProduto];
    }

    // Atualiza o input do Modal (se estiver aberto)
    if (produtoModalId === idProduto) {
        const inputModal = document.getElementById('qtd-modal');
        if (inputModal) inputModal.value = carrinho[idProduto];
    }

    calcularTotal();
}

// Wrapper para alterar quantidade pelos botões do Modal
window.alterarQtdDoModal = function(mudanca) {
    if (produtoModalId) {
        const produto = produtosCache.find(p => p.id === produtoModalId);
        const passo = produto.passo || 1;
        window.alterarQtd(produtoModalId, mudanca * passo);
    }
}

function calcularTotal(){
    let totalEmReais = 0;

    produtosCache.forEach(p => {
        if (carrinho[p.id]) {
            totalEmReais += p.preco * carrinho[p.id];
        }
    });

    const spanTotal = document.getElementById('valor-total');
    if(spanTotal){
        spanTotal.innerText = totalEmReais.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
    }
}


//MODAL DE DETALHES E SLIDER DE IMAGENS

window.abrirModal = function(idProduto){
    console.log("Abrindo modal do produto:", idProduto);

    const produto = produtosCache.find(p => p.id === idProduto);
    if (!produto) {
        console.error("Produto não encontrado no cache!");
        return;
    }
    
    produtoModalId = idProduto;

    // Atualiza infos básicas
    const qtdAtual = carrinho[idProduto] || 0;
    const inputModal = document.getElementById('qtd-modal');
    if(inputModal) inputModal.value = qtdAtual;

    document.getElementById('modal-titulo').innerText = produto.nome;
    document.getElementById('modal-desc').innerText = produto.descricao || "";
    document.getElementById('modal-preco').innerText = "R$ " + parseFloat(produto.preco).toLocaleString('pt-BR', {minimumFractionDigits: 2});

    // Monta o Slider
    const containerImg = document.getElementById('slider-produto');
    if(!containerImg) {
        alert("Erro: O HTML do modal de detalhes sumiu. Verifique o index.html");
        return;
    }

    containerImg.innerHTML = "";

    const listaImagens = produto.imagens && produto.imagens.length > 0 
    ? produto.imagens 
    : ['https://placehold.co/300?text=Sem+Foto'];

    listaImagens.forEach((url, index) => {
        const img = document.createElement('img');
        img.src = url;
        img.classList.add('slide');
        if (index === 0) img.classList.add('atual');
        containerImg.appendChild(img);
    });

    // Cria os dots se tiver mais de uma foto
    if(listaImagens.length > 1){
        const divDots = document.createElement('div');
        divDots.classList.add('indicadores');
        listaImagens.forEach((_, index) => {
            const dot = document.createElement('span');
            dot.classList.add('dot');
            if(index === 0) dot.classList.add('ativo');
            dot.onclick = () => window.irParaSlide(index);
            divDots.appendChild(dot);
        });
        containerImg.appendChild(divDots);
    }
    
    slideIndex = 0;
    document.getElementById('janela-modal').style.display = 'flex';
}

window.fecharModal = function(){
    document.getElementById('janela-modal').style.display = 'none';
    produtoModalId = null;
}

// Funções de Navegação do Slider
window.mostrarSlide = function(n){
    const slides = document.querySelectorAll('.slide');
    const dots = document.querySelectorAll('.dot')

    if(slides.length === 0) return;

    if (n >= slides.length) slideIndex = 0;
    else if (n < 0) slideIndex = slides.length - 1;
    else slideIndex = n;

    slides.forEach(slide => slide.classList.remove('atual'));
    dots.forEach(dot => dot.classList.remove('ativo'));

    slides[slideIndex].classList.add('atual');
    if (dots.length > 0) dots[slideIndex].classList.add('ativo');
}

window.irParaSlide = function(n) {
    window.mostrarSlide(n);
}

// Lógica de Swipe (Dedo na tela)
let touchstartX = 0;
let touchendX = 0;
const sliderContainer = document.getElementById('slider-produto');

if(sliderContainer){
    sliderContainer.addEventListener('touchstart', function(event){
        touchstartX = event.changedTouches[0].screenX;
    }, false);

    sliderContainer.addEventListener('touchend', function(event) {
        touchendX = event.changedTouches[0].screenX;
        handleGesture();
    }, false);
}

function handleGesture(){
    if (touchendX < touchstartX - 50) { 
        window.mostrarSlide(slideIndex + 1);
    }
    if (touchendX > touchstartX + 50) {
        window.mostrarSlide(slideIndex - 1);
    }
}

// Fechar modal clicando fora
document.getElementById('janela-modal').addEventListener('click', function(e) {
    if (e.target === this) window.fecharModal();
});



// CHECKOUT E ENVIO WHATSAPP


window.irParaCheckout = function() {
    const qtdTotal = Object.values(carrinho).reduce((a, b) => a + b, 0);

    if (qtdTotal === 0) {
        alert("Seu carrinho está vazio!");
        return;
    }

    document.getElementById('tela-checkout').style.display = 'block';
    document.body.style.overflow = 'hidden'; 
    calcularTotal(); 
}

window.voltarParaCardapio = function() {
    document.getElementById('tela-checkout').style.display = 'none';
    document.body.style.overflow = 'auto'; 
}

// Validação dos inputs para liberar botões
window.verificarCheckout = function() {
    const nome = document.getElementById('nome').value;
    const endereco = document.getElementById('endereco').value;

    const btnWhatsApp = document.getElementById('btn-whatsApp');
    const btnCopiar = document.getElementById('btn-copiar');

    if (nome.trim().length > 0 && endereco.trim().length > 0 ){
        btnWhatsApp.disabled = false;
        btnCopiar.disabled = false;

        btnWhatsApp.classList.remove('desabilitado');
        btnCopiar.classList.remove('desabilitado'); 
    } else {
        btnWhatsApp.disabled = true;
        btnCopiar.disabled = true;

        btnWhatsApp.classList.add('desabilitado');
        btnCopiar.classList.add('desabilitado');
    }
}

// Event Listeners dos botões finais
document.addEventListener('DOMContentLoaded', () => {
    const btnZap = document.getElementById('btn-whatsApp');
    const btnCopy = document.getElementById('btn-copiar');

    if(btnZap) btnZap.onclick = enviarZap;
    if(btnCopy) btnCopy.onclick = copiarPedido;
});

function gerarTextoPedido() {
    const nome = document.getElementById('nome').value;
    const endereco = document.getElementById('endereco').value; 
    const observacao = document.getElementById('observacao').value; 

    let mensagem = "*NOVO PEDIDO REALIZADO* 🛒\n\n";
    mensagem += `👤 *Cliente:* ${nome}\n`;
    mensagem += `📍 *Endereço:* ${endereco}\n`;
    mensagem += "----------------------------------\n";

    let totalCarrinho = 0;
    
    produtosCache.forEach(produto => {
        const qtd = carrinho[produto.id];
        if (qtd > 0) {
            const subtotal = produto.preco * qtd;
            totalCarrinho += subtotal;
            
            const subtotalFormatado = subtotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
            mensagem += `${qtd}x ${produto.nome} - ${subtotalFormatado}\n`;
        }
    });

    const totalFinal = totalCarrinho.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    mensagem += `\n*💰 Valor Total: ${totalFinal}*`;
    
    if (observacao.trim().length > 0) {
        mensagem += `\n\n📝 *Observação:*\n${observacao}`;
    }

    return mensagem;
}

function enviarZap() {
    if(!numeroWhatsAppLoja) {
        alert("Erro: O número da loja ainda não foi carregado. Tente recarregar a página.");
        return;
    }

    const mensagem = gerarTextoPedido();
    const link = `https://wa.me/55${numeroWhatsAppLoja}?text=${encodeURIComponent(mensagem)}`;
    window.open(link, '_blank');
}

function copiarPedido() {
    const mensagem = gerarTextoPedido();

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(mensagem)
            .then(() => {
                alert("Pedido copiado para a área de transferência!");
            })
            .catch(err => {
                console.error("Erro no método moderno, tentando fallback...", err);
                copiarMetodoAntigo(mensagem);
            });
    } else {
        // Fallback para HTTP ou navegadores antigos
        copiarMetodoAntigo(mensagem);
    }
}

function copiarMetodoAntigo(texto) {
    const textArea = document.createElement("textarea");
    textArea.value = texto;
    
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    textArea.style.top = "0";
    
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    try {
        const sucesso = document.execCommand('copy');
        if (sucesso) {
            alert("Pedido copiado para a área de transferência!");
        } else {
            alert("Seu navegador bloqueou a cópia automática. Tente selecionar e copiar manualmente.");
        }
    } catch (err) {
        console.error('Erro ao copiar:', err);
        alert("Erro ao copiar o texto.");
    }

    document.body.removeChild(textArea);
}


// INICIALIZAÇÃO
carregarCardapio();
buscarConfiguracoes();