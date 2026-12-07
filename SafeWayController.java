package com.safeway.controller;

import com.safeway.model.Assinatura;
import com.safeway.model.Ocorrencia;
import com.safeway.repo.AssinaturaRepository;
import com.safeway.repo.OcorrenciaRepository;
import com.safeway.service.EmailAlertaService;
import com.safeway.service.IndicadoresService;
import com.safeway.service.RegioesData;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.*;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api")
public class SafeWayController {

    private static final Pattern EMAIL_RE = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");
    private static final Pattern DATA_RE = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");

    private final OcorrenciaRepository ocRepo;
    private final AssinaturaRepository subRepo;
    private final EmailAlertaService emailService;
    private final IndicadoresService indService;

    public SafeWayController(
            OcorrenciaRepository ocRepo,
            AssinaturaRepository subRepo,
            EmailAlertaService emailService,
            IndicadoresService indService) {
        this.ocRepo = ocRepo;
        this.subRepo = subRepo;
        this.emailService = emailService;
        this.indService = indService;
    }

    @GetMapping("/saude")
    public Map<String, Object> saude() {
        return Map.of("ok", true);
    }

    @PutMapping("/assinaturas")
    public ResponseEntity<?> salvarAssinatura(@RequestBody Map<String, Object> body) {
        String email = str(body.get("email"));
        if (!EMAIL_RE.matcher(email).matches()) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Email inválido."));
        }
        String nome = cut(str(body.get("nome")), 80);
        boolean ativo = Boolean.TRUE.equals(body.get("ativo"));

        List> bairros = new ArrayList<>();
        if (body.get("bairros") instanceof List<?> rawList) {
            for (Object item : rawList) {
                if (bairros.size() >= 20) break;
                if (item instanceof Map<?, ?> m) {
                    String c = str(m.get("cidade"));
                    String b = str(m.get("bairro"));
                    if (!c.isEmpty() && !b.isEmpty()) {
                        bairros.add(Map.of("cidade", cut(c, 60), "bairro", cut(b, 60)));
                    }
                }
            }
        }

        List<String> tipos = new ArrayList<>();
        if (body.get("tipos") instanceof List<?> rawTipos) {
            for (Object t : rawTipos) {
                String ts = str(t);
                if (RegioesData.CATS.containsKey(ts)) tipos.add(ts);
            }
        }

        Assinatura sub = subRepo.findById(email).orElseGet(() -> {
            Assinatura s = new Assinatura();
            s.setEmail(email);
            return s;
        });
        sub.setNome(nome);
        sub.setAtivo(ativo);
        sub.setBairrosJson(emailService.writeJson(bairros));
        sub.setTiposJson(emailService.writeJson(tipos));

        boolean precisaConfirmar = sub.isAtivo() && !sub.isConfirmado() && !sub.isPediuConfirmacao();
        if (precisaConfirmar) sub.setPediuConfirmacao(true);

        subRepo.save(sub);
        if (precisaConfirmar) emailService.enviarConfirmacao(sub);

        return ResponseEntity.ok(Map.of("ok", true, "confirmado", sub.isConfirmado()));
    }

    @PostMapping("/ocorrencias")
    public ResponseEntity<?> criarOcorrencia(@RequestBody Map<String, Object> body) {
        String tipo = str(body.get("tipo"));
        String cidade = cut(str(body.get("cidade")), 60);
        String bairro = cut(str(body.get("bairro")), 60);
        String desc = cut(str(body.get("desc")).trim(), 500);
        String fonte = cut(str(body.get("fonte")), 120);
        String autorEmail = str(body.get("autorEmail"));

        if (!RegioesData.CATS.containsKey(tipo) || cidade.isEmpty() || bairro.isEmpty() || desc.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Dados da ocorrência incompletos."));
        }

        long now = System.currentTimeMillis();
        Ocorrencia oc = new Ocorrencia();
        oc.setTipo(tipo);
        oc.setCidade(cidade);
        oc.setBairro(bairro);
        oc.setDescricao(desc);
        oc.setFonte(fonte);
        oc.setSituacao("aberta");
        oc.setValidacaoStatus("");
        oc.setCriadaEm(now);
        oc.setAtualizadaEm(now);
        oc = ocRepo.save(oc);

        int enviados = emailService.notificarOcorrencia(oc, autorEmail);
        return ResponseEntity.ok(Map.of("ok", true, "id", oc.getId(), "enviados", enviados));
    }

    @PostMapping("/ocorrencias/{id}/validacao-cidadao")
    public ResponseEntity<?> validarResolucaoCidadao(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body) {

        String decisao = str(body.get("decisao"));
        String motivo = cut(str(body.get("motivo")).trim(), 300);
        String cidadao = cut(str(body.get("cidadao")).trim(), 80);

        if (!"confirmar".equals(decisao) && !"contestar".equals(decisao)) {
            return ResponseEntity.badRequest()
                    .body(Map.of("erro", "Decisão inválida. Use 'confirmar' ou 'contestar'."));
        }

        if ("contestar".equals(decisao) && motivo.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("erro", "Informe o motivo da contestação."));
        }

        return ocRepo.findById(id).map(oc -> {
            long now = System.currentTimeMillis();
            oc.setAtualizadaEm(now);

            if ("confirmar".equals(decisao)) {
                oc.setSituacao("resolvida");
                oc.setValidacaoStatus("confirmada");
            } else {
                oc.setSituacao("em_analise");
                oc.setValidacaoStatus("contestada");
                oc.setContestacaoMotivo(motivo);
                oc.setContestacaoAutor(cidadao.isEmpty() ? "Cidadão" : cidadao);
                oc.setContestadaEm(now);
            }

            ocRepo.save(oc);

            Map<String, Object> resposta = new LinkedHashMap<>();
            resposta.put("ok", true);
            resposta.put("id", oc.getId());
            resposta.put("decisao", decisao);
            resposta.put("situacaoAtual", oc.getSituacao());
            resposta.put("validacaoStatus", oc.getValidacaoStatus());
            resposta.put("motivo", oc.getContestacaoMotivo());
            resposta.put("cidadao", oc.getContestacaoAutor());
            resposta.put("registradoEm", now);
            return ResponseEntity.ok((Object) resposta);
        }).orElseGet(() -> ResponseEntity.status(404)
                .body(Map.of("erro", "Ocorrência não encontrada.")));
    }

    @GetMapping("/indicadores")
    public ResponseEntity<?> indicadores(
            @RequestParam(required = false) String de,
            @RequestParam(required = false) String ate,
            @RequestParam(required = false) String cidade,
            @RequestParam(required = false) String bairro,
            @RequestParam(required = false) String tipo) {

        String err = validarFiltros(de, ate, tipo);
        if (err != null) return ResponseEntity.badRequest().body(Map.of("erro", err));
        return ResponseEntity.ok(indService.calcular(de, ate, cidade, bairro, tipo));
    }

    @GetMapping("/ocorrencias/recentes")
    public ResponseEntity<?> recentes(
            @RequestParam(required = false) String de,
            @RequestParam(required = false) String ate,
            @RequestParam(required = false) String cidade,
            @RequestParam(required = false) String bairro,
            @RequestParam(required = false) String tipo,
            @RequestParam(required = false) String situacao,
            @RequestParam(defaultValue = "15") int limite) {

        String err = validarFiltros(de, ate, tipo);
        if (err != null) return ResponseEntity.badRequest().body(Map.of("erro", err));

        String sit = (situacao != null && RegioesData.SITUACOES.contains(situacao)) ? situacao : "";
        int lim = Math.min(Math.max(limite, 1), 50);

        var spec = indService.buildSpec(de, ate, cidade, bairro, tipo, sit);
        var page = ocRepo.findAll(spec, PageRequest.of(0, lim, Sort.by(Sort.Order.desc("criadaEm"), Sort.Order.desc("id"))));

        List> itens = page.getContent().stream().map(o -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", o.getId());
            m.put("tipo", o.getTipo());
            m.put("cidade", o.getCidade());
            m.put("bairro", o.getBairro());
            m.put("descricao", o.getDescricao());
            m.put("fonte", o.getFonte());
            m.put("situacao", o.getSituacao());
            m.put("validacao_status", o.getValidacaoStatus() == null ? "" : o.getValidacaoStatus());
            m.put("contestacao_motivo", o.getContestacaoMotivo() == null ? "" : o.getContestacaoMotivo());
            m.put("contestacao_autor", o.getContestacaoAutor() == null ? "" : o.getContestacaoAutor());
            m.put("contestada_em", o.getContestadaEm());
            m.put("criada_em", o.getCriadaEm());
            return m;
        }).toList();

        return ResponseEntity.ok(Map.of("itens", itens, "total", page.getTotalElements()));
    }

    @PatchMapping("/ocorrencias/{id}/situacao")
    public ResponseEntity<?> atualizarSituacao(@PathVariable Long id, @RequestBody Map<String, Object> body) {
        String situacao = str(body.get("situacao"));
        if (!RegioesData.SITUACOES.contains(situacao)) {
            return ResponseEntity.badRequest().body(Map.of("erro", "Situação deve ser: " + String.join(", ", RegioesData.SITUACOES) + "."));
        }
        return ocRepo.findById(id).map(oc -> {
            if ("resolvida".equals(situacao) && "contestada".equals(oc.getValidacaoStatus())) {
                oc.setValidacaoStatus("aguardando_revalidacao");
            }
            oc.setSituacao(situacao);
            oc.setAtualizadaEm(System.currentTimeMillis());
            ocRepo.save(oc);
            return ResponseEntity.ok((Object) Map.of("ok", true));
        }).orElseGet(() -> ResponseEntity.status(404).body(Map.of("erro", "Ocorrência não encontrada.")));
    }

    @GetMapping(value = "/confirmar", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> confirmar(@RequestParam(defaultValue = "") String e, @RequestParam(defaultValue = "") String t) {
        Assinatura s = subRepo.findById(e).orElse(null);
        if (s == null || !emailService.tokenOk(e, t)) {
            return ResponseEntity.badRequest().body(pagina("Link inválido."));
        }
        s.setConfirmado(true);
        subRepo.save(s);
        return ResponseEntity.ok(pagina("Email confirmado. Você vai receber os alertas dos seus bairros."));
    }

    @GetMapping(value = "/descadastrar", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> descadastrar(@RequestParam(defaultValue = "") String e, @RequestParam(defaultValue = "") String t) {
        Assinatura s = subRepo.findById(e).orElse(null);
        if (s == null || !emailService.tokenOk(e, t)) {
            return ResponseEntity.badRequest().body(pagina("Link inválido."));
        }
        s.setAtivo(false);
        subRepo.save(s);
        return ResponseEntity.ok(pagina("Pronto: você não receberá mais alertas por email."));
    }

    private String validarFiltros(String de, String ate, String tipo) {
        if (tipo != null && !tipo.isBlank() && !RegioesData.CATS.containsKey(tipo)) {
            return "Categoria inválida. Use: " + String.join(", ", RegioesData.CATS.keySet()) + ".";
        }
        if ((de != null && !de.isBlank() && !DATA_RE.matcher(de).matches())
                || (ate != null && !ate.isBlank() && !DATA_RE.matcher(ate).matches())) {
            return "Use datas no formato AAAA-MM-DD.";
        }
        if (de != null && !de.isBlank() && ate != null && !ate.isBlank()) {
            if (LocalDate.parse(de).isAfter(LocalDate.parse(ate))) return "Período inválido.";
        }
        return null;
    }

    private static String pagina(String msg) {
        return "<!doctype html><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
                + "<body style=\"font-family:system-ui;background:#000;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0\">"
                + "<p style=\"font-size:1.1rem\">" + msg + "</p></body>";
    }

    private static String str(Object o) { return o == null ? "" : String.valueOf(o); }
    private static String cut(String s, int max) { return s.length() > max ? s.substring(0, max) : s; }
}
