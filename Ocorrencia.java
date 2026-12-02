package com.safeway.model;

import jakarta.persistence.*;

@Entity
@Table(name = "ocorrencias", indexes = {
        @Index(name = "ix_oc_regiao_data", columnList = "cidade,bairro,criadaEm")
})
public class Ocorrencia {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 30)
    private String tipo;

    @Column(nullable = false, length = 60)
    private String cidade;

    @Column(nullable = false, length = 60)
    private String bairro;

    @Column(nullable = false, length = 500)
    private String descricao;

    @Column(nullable = false, length = 120)
    private String fonte = "";

    @Column(nullable = false, length = 30)
    private String situacao = "aberta";

    @Column(length = 30)
    private String validacaoStatus = "";

    @Column(length = 300)
    private String contestacaoMotivo = "";

    @Column(length = 80)
    private String contestacaoAutor = "";

    private Long contestadaEm;

    @Column(nullable = false)
    private Long criadaEm;

    @Column(nullable = false)
    private Long atualizadaEm;

    public Long getId() { return id; }

    public String getTipo() { return tipo; }
    public void setTipo(String tipo) { this.tipo = tipo; }

    public String getCidade() { return cidade; }
    public void setCidade(String cidade) { this.cidade = cidade; }

    public String getBairro() { return bairro; }
    public void setBairro(String bairro) { this.bairro = bairro; }

    public String getDescricao() { return descricao; }
    public void setDescricao(String descricao) { this.descricao = descricao; }

    public String getFonte() { return fonte; }
    public void setFonte(String fonte) { this.fonte = fonte; }

    public String getSituacao() { return situacao; }
    public void setSituacao(String situacao) { this.situacao = situacao; }

    public String getValidacaoStatus() { return validacaoStatus; }
    public void setValidacaoStatus(String validacaoStatus) { this.validacaoStatus = validacaoStatus; }

    public String getContestacaoMotivo() { return contestacaoMotivo; }
    public void setContestacaoMotivo(String contestacaoMotivo) { this.contestacaoMotivo = contestacaoMotivo; }

    public String getContestacaoAutor() { return contestacaoAutor; }
    public void setContestacaoAutor(String contestacaoAutor) { this.contestacaoAutor = contestacaoAutor; }

    public Long getContestadaEm() { return contestadaEm; }
    public void setContestadaEm(Long contestadaEm) { this.contestadaEm = contestadaEm; }

    public Long getCriadaEm() { return criadaEm; }
    public void setCriadaEm(Long criadaEm) { this.criadaEm = criadaEm; }

    public Long getAtualizadaEm() { return atualizadaEm; }
    public void setAtualizadaEm(Long atualizadaEm) { this.atualizadaEm = atualizadaEm; }
}
