// Modèles de projet : les postes à prévoir. Les montants restent vides, c'est toi qui les mets.
export const TEMPLATES = [
  { id: 'livre', name: 'Livre ou guide', unit: 'exemplaire', color: 'yellow', lines: [['Rédaction et relecture', 'c621'], ['Mise en page et couverture', 'c621'], ['Impression', 'c602'], ['Publicité', 'c623'], ['Livraison', 'c624']] },
  { id: 'formation', name: 'Formation', unit: 'inscription', color: 'blue', lines: [['Préparation du contenu', 'c621'], ['Tournage et montage', 'c621'], ['Salle ou plateforme', 'c613'], ['Publicité', 'c623'], ['Supports et accueil', 'c625']] },
  { id: 'produit', name: 'Lancement de produit', unit: 'boîte', color: 'coral', lines: [['Formulation et essais', 'c617'], ['Matières premières', 'c601'], ['Emballages', 'c602'], ['Analyses en laboratoire', 'c604'], ['Machines et moules', 'i215'], ['Publicité', 'c623'], ['Livraison', 'c624']] },
  { id: 'service', name: 'Mission pour un client', unit: 'mission', color: 'mint', lines: [['Sous-traitance', 'c611'], ['Déplacements', 'c625'], ['Logiciels et outils', 'c618']] },
  { id: 'evenement', name: 'Salon ou événement', unit: 'participant', color: 'pink', lines: [['Stand ou salle', 'c613'], ['Déplacement et hôtel', 'c625'], ['Impression et décor', 'c623'], ['Échantillons', 'c601']] },
  { id: 'vide', name: 'Projet vide', unit: 'vente', color: 'lilac', lines: [] },
];
