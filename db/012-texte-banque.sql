-- Un retrait renommé à la main garde le texte de la banque, retrouvé dans l'historique
update ops o set bank = x.t from (select distinct on (row_id) row_id, before->>'label' t from audit where tbl = 'ops' and before->>'label' is not null order by row_id, at) x
where x.row_id = o.id and coalesce(o.bank, '') = '' and o.label <> x.t and x.t ~* '^retrait d.esp';
