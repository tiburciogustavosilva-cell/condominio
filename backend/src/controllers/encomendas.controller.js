const service = require('../services/encomendas.service');

module.exports = {
  listar: async (req, res) => res.json(await service.listar(req.usuario)),
  criar: async (req, res) => res.status(201).json(await service.criar(req.usuario, req.body)),
  foto: async (req, res) => res.type('image/webp').send(await service.foto(req.usuario, req.params.id)),
  video: async (req, res) => {
    const { video, videoMime } = await service.video(req.usuario, req.params.id);
    res.type(videoMime).send(video);
  },
  retirar: async (req, res) => {
    await service.retirar(req.usuario, req.params.id, req.body);
    res.status(204).end();
  },
  gerarQrRetirada: async (req, res) => res.json(await service.gerarQrRetirada(req.usuario, req.params.id)),
  retirarComQr: async (req, res) => {
    await service.retirarComQr(req.usuario, req.body.token);
    res.status(204).end();
  },
  desbloquear: async (req, res) => {
    await service.desbloquear(req.usuario, req.params.id);
    res.status(204).end();
  },
  remover: async (req, res) => {
    await service.remover(req.usuario, req.params.id);
    res.status(204).end();
  },
  adicionarAutorizado: async (req, res) =>
    res.status(201).json(await service.adicionarAutorizado(req.usuario, req.params.id, req.body.nome)),
  removerAutorizado: async (req, res) => {
    await service.removerAutorizado(req.usuario, req.params.id, req.params.autorizadoId);
    res.status(204).end();
  }
};
