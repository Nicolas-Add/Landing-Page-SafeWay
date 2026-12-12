package br.com.safeway.model;

import com.google.gson.JsonObject;

import java.time.LocalDate;

/** Usuário (qualquer perfil) com os dados da prefeitura vinculada, quando houver. */
public record Usuario(
        int id, String nome, String email, String tipo, String senhaHash,
        Integer idPrefeitura, LocalDate nascimento, boolean receberEmail,
        String cidadePerfil, String bairroPerfil,
        String prefeituraNome, String prefeituraCnpj, String prefeituraTelefone, String prefeituraCidade,
        Integer prefeituraIdCidade) {

    public boolean eh(String... tipos) {
        for (String t : tipos) if (t.equals(tipo)) return true;
        return false;
    }

    /** Representação enviada ao front (nunca inclui a senha). */
    public JsonObject toJson() {
        JsonObject o = new JsonObject();
        o.addProperty("id", id);
        o.addProperty("nome", nome);
        o.addProperty("email", email);
        o.addProperty("role", Papel.paraFront(tipo));
        o.addProperty("receberEmail", receberEmail);
        o.addProperty("nasc", nascimento == null ? null : nascimento.toString());
        if (idPrefeitura != null) {
            JsonObject p = new JsonObject();
            p.addProperty("id", idPrefeitura);
            p.addProperty("nome", prefeituraNome);
            p.addProperty("cnpj", prefeituraCnpj);
            p.addProperty("telefone", prefeituraTelefone);
            p.addProperty("cidade", prefeituraCidade);
            if (prefeituraIdCidade != null) p.addProperty("idCidade", prefeituraIdCidade);
            o.add("prefeitura", p);
            o.addProperty("cidade", prefeituraCidade);
            if (prefeituraIdCidade != null) o.addProperty("idCidade", prefeituraIdCidade);
            o.addProperty("bairro", "");
        } else {
            o.addProperty("cidade", cidadePerfil == null ? "" : cidadePerfil);
            o.addProperty("bairro", bairroPerfil == null ? "" : bairroPerfil);
        }
        return o;
    }
}
