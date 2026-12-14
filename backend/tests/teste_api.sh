A=localhost:8080/api
j(){ curl -s -X "$1" "$A$2" -H 'Content-Type: application/json' ${3:+-H "Authorization: Bearer $3"} ${4:+-d "$4"} -w ' [%{http_code}]\n'; }
tok(){ python3 -c "import sys,json;print(json.load(sys.stdin)['token'])"; }
echo "--- registro usuário"; R=$(curl -s -X POST $A/auth/registro -H 'Content-Type: application/json' -d '{"nome":"Maria Silva","email":"maria@x.com","nasc":"1995-03-10","senha":"abc123","receberEmail":true}'); echo "$R" | cut -c1-220; TU=$(echo "$R"|tok)
echo "--- email duplicado"; j POST /auth/registro "" '{"nome":"Maria","email":"MARIA@x.com","nasc":"1995-03-10","senha":"abc123"}'
echo "--- senha curta"; j POST /auth/registro "" '{"nome":"Zé","email":"ze@x.com","nasc":"1995-03-10","senha":"123"}'
echo "--- login por nome"; j POST /auth/login "" '{"identificador":"maria silva","senha":"abc123"}' | cut -c1-100
echo "--- login errado"; j POST /auth/login "" '{"identificador":"maria@x.com","senha":"errada"}'
echo "--- hash no banco"; su postgres -c "psql -d safeway -tAc \"select left(senha_hash,40) from usuario where email='maria@x.com'\""
echo "--- prefeitura CNPJ inválido"; j POST /auth/registro-prefeitura "" '{"nome":"Prefeitura de Canoas","cnpj":"11222333000199","telefone":"5134624000","cidade":"Canoas","email":"pref@canoas.rs.gov.br","senha":"pref123"}'
echo "--- prefeitura ok"; P=$(curl -s -X POST $A/auth/registro-prefeitura -H 'Content-Type: application/json' -d '{"nome":"Prefeitura de Canoas","cnpj":"11.222.333/0001-81","telefone":"(51) 3462-4000","cidade":"canoas","email":"pref@canoas.rs.gov.br","senha":"pref123"}'); echo "$P"|cut -c1-420; TP=$(echo "$P"|tok)
echo "--- 2a prefeitura mesma cidade"; j POST /auth/registro-prefeitura "" '{"nome":"Outra","cnpj":"45.723.174/0001-10","telefone":"5134624001","cidade":"Canoas","email":"o@x.com","senha":"pref123"}'
echo "--- criar ocorrência (usuário)"; O=$(curl -s -X POST $A/ocorrencias -H 'Content-Type: application/json' -H "Authorization: Bearer $TU" -d '{"titulo":"Buraco na rua","tipo":"obras","desc":"Buraco grande","local":"Rua Boqueirão, 100","lat":-29.92,"lng":-51.18,"cidade":"Canoas","bairro":"Centro","fonte":"","oculto":true,"imagem":""}'); echo "$O"|cut -c1-330; ID=$(echo "$O"|python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")
echo "--- prefeitura NÃO registra"; j POST /ocorrencias "$TP" '{"titulo":"x","tipo":"obras","desc":"d","local":"l","lat":1,"lng":1,"cidade":"Canoas","bairro":"Centro"}'
echo "--- visitante vê oculta sem identidade"; curl -s $A/ocorrencias | python3 -c "import sys,json;o=json.load(sys.stdin)[0];print({k:o.get(k) for k in ('titulo','oculto','nome','usuarioId','situacao','statusModeracao')})"
echo "--- comentar (prefeitura)"; j POST /ocorrencias/$ID/comentarios "$TP" '{"texto":"Vamos verificar"}'
echo "--- prefeitura altera situação"; j PUT /ocorrencias/$ID/situacao "$TP" '{"situacao":"em_andamento"}'
echo "--- usuário NÃO altera situação"; j PUT /ocorrencias/$ID/situacao "$TU" '{"situacao":"resolvida"}'
echo "--- usuário NÃO modera"; j PUT /ocorrencias/$ID/moderacao "$TU" '{"status":"Verificada"}'
TA=$(curl -s -X POST $A/auth/login -H 'Content-Type: application/json' -d '{"identificador":"admin@gmail.com","senha":"admin123"}'|tok)
UID_=$(curl -s $A/usuarios -H "Authorization: Bearer $TA" | python3 -c "import sys,json;print([u['id'] for u in json.load(sys.stdin) if u['email']=='maria@x.com'][0])")
echo "--- admin promove maria"; j PUT /usuarios/$UID_/papel "$TA" '{"papel":"moderator"}'
echo "--- maria (moderadora) modera"; j PUT /ocorrencias/$ID/moderacao "$TU" '{"status":"Verificada"}'
echo "--- moderadora NÃO registra"; j POST /ocorrencias "$TU" '{"titulo":"x"}'
PP=$(curl -s -X POST $A/auth/registro-prefeitura -H 'Content-Type: application/json' -d '{"nome":"Prefeitura de Porto Alegre","cnpj":"45.723.174/0001-10","telefone":"5132895000","cidade":"Porto Alegre","email":"pref@poa.rs.gov.br","senha":"pref123"}'|tok)
echo "--- prefeitura de OUTRA cidade NÃO altera"; j PUT /ocorrencias/$ID/situacao "$PP" '{"situacao":"resolvida"}'
echo "--- histórico"; su postgres -c "psql -d safeway -tAc \"select status_anterior||' -> '||status_novo from historico_status\""
echo "--- /usuarios sem token"; j GET /usuarios
echo "--- token adulterado"; j GET /auth/me "${TU}x"
echo "--- DELETE por não-dono / dono"; j DELETE /ocorrencias/$ID "$TP"; j DELETE /ocorrencias/$ID "$TU"
echo "--- perfil: atualizar e e-mail em uso"; j PUT /usuarios/me "$TU" '{"nome":"Maria S.","email":"pref@poa.rs.gov.br"}'
