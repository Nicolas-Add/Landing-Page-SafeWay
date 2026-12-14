-- Execute como superusuário do PostgreSQL (ex.: psql -U postgres -f criar_banco.sql)
-- Cria o usuário e o banco usados pelo back-end do SafeWay.
-- TROQUE a senha abaixo e use a mesma em SAFEWAY_DB_PASSWORD.
CREATE USER safeway WITH PASSWORD 'safeway';
CREATE DATABASE safeway OWNER safeway ENCODING 'UTF8';
