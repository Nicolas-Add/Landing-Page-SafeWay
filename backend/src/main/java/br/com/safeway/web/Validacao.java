package br.com.safeway.web;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;

import java.util.regex.Pattern;

/** Validações de entrada e leitura segura de campos JSON. */
public final class Validacao {
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]{2,}$");

    private Validacao() {}

    /** Lê um campo como texto aparado ("" se ausente ou nulo). */
    public static String texto(JsonObject o, String chave) {
        JsonElement e = o.get(chave);
        return e == null || e.isJsonNull() ? "" : e.getAsString().trim();
    }

    public static boolean bool(JsonObject o, String chave, boolean padrao) {
        JsonElement e = o.get(chave);
        return e == null || e.isJsonNull() ? padrao : e.getAsBoolean();
    }

    public static String email(String valor) {
        String e = valor.trim().toLowerCase();
        if (e.length() > 255 || !EMAIL.matcher(e).matches())
            throw ApiException.invalido("Digite um email válido, como nome@email.com.");
        return e;
    }

    public static String nome(String valor, int min, int max, String rotulo) {
        String n = valor.trim().replaceAll("\\s+", " ");
        if (n.length() < min || n.length() > max)
            throw ApiException.invalido(rotulo + " deve ter entre " + min + " e " + max + " caracteres.");
        return n;
    }

    public static void senha(String senha) {
        if (senha.length() < 6) throw ApiException.invalido("A senha deve ter pelo menos 6 caracteres.");
        if (senha.length() > 128) throw ApiException.invalido("A senha é longa demais.");
    }

    public static String somenteDigitos(String valor) {
        return valor.replaceAll("\\D", "");
    }

    public static String cnpj(String valor) {
        String d = somenteDigitos(valor);
        if (!cnpjValido(d)) throw ApiException.invalido("Informe um CNPJ válido.");
        return d;
    }

    public static String telefone(String valor) {
        String d = somenteDigitos(valor);
        if (d.length() < 10 || d.length() > 11) throw ApiException.invalido("Informe um telefone com DDD (10 ou 11 dígitos).");
        return d;
    }

    static boolean cnpjValido(String d) {
        if (!d.matches("\\d{14}") || d.chars().distinct().count() == 1) return false;
        int[] p1 = {5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2};
        int[] p2 = {6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2};
        return digito(d, p1) == d.charAt(12) - '0' && digito(d, p2) == d.charAt(13) - '0';
    }

    private static int digito(String d, int[] pesos) {
        int soma = 0;
        for (int i = 0; i < pesos.length; i++) soma += (d.charAt(i) - '0') * pesos[i];
        int r = soma % 11;
        return r < 2 ? 0 : 11 - r;
    }
}
