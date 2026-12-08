/**
 * Configuração do cliente.
 */
window.BABEL_TOWER_CONFIG = {

  /**
   * Deixe vazio quando a interface for servida pelo próprio Node — que é o
   * caso rodando local e também através do túnel do Cloudflare.
   *
   * Preencha só se a interface estiver hospedada separada do relay:
   *   serverUrl: 'https://relay.seudominio.com'
   */
  serverUrl: '',

  /**
   * Servidores TURN.
   *
   * O WebRTC tenta conexão direta entre os navegadores usando STUN. Isso falha
   * quando os dois lados estão atrás de NAT simétrico — e CGNAT, comum em
   * provedores residenciais brasileiros, é exatamente esse caso.
   *
   * Sintoma: a chamada conecta, os nomes aparecem, mas o vídeo do outro nunca
   * chega e o estado da conexão vai para "failed". A tradução continua
   * funcionando, porque ela passa pelo servidor e não é P2P.
   *
   * O TURN resolve retransmitindo o tráfego por um servidor intermediário.
   * Exemplo de preenchimento:
   *
   *   turn: [
   *     {
   *       urls: ['turn:servidor:3478', 'turn:servidor:3478?transport=tcp'],
   *       username: 'usuario',
   *       credential: 'senha'
   *     }
   *   ]
   */
  turn: []
};
