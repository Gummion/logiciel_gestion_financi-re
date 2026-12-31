-- Suivi des retraits : « me le redemander le… »
alter table ops add column later date;
-- Une vente reçue sur un compte privé tant qu'on ne sait pas qui la déclare : ni revenu privé, ni vente de la société
insert into categories (id, acc, label, dir, grp, kw, pos) values ('pav', '', 'Vente, vendeur à confirmer', 'in', 'Personnel (privé)', '', 58) on conflict (id) do nothing;
-- Le papier suit la ligne qu'il prouve : ligne enlevée ou baissée, preuve enlevée ou baissée
alter table op_lines add column piece text;
