import Link from 'next/link';
import { Logo } from '@/components/ui';

export const metadata = { title: "Conditions générales d'utilisation — SONORA" };

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col items-center px-4 py-10">
      <Link href="/" className="mb-8"><Logo size={30} /></Link>
      <article className="w-full max-w-2xl card p-7 sm:p-10 anim-fade-up prose-sonora">
        <h1 className="font-display font-extrabold text-2xl mb-1">Conditions générales d'utilisation</h1>
        <p className="text-sm text-muted mb-6">Dernière mise à jour : novembre 2026</p>

        <h2>1. Objet du service</h2>
        <p>
          SONORA est une application de bibliothèque musicale personnelle. Elle vous permet
          d'importer vos propres fichiers audio, de les organiser (playlists, albums, artistes,
          favoris), de les écouter en streaming et, si vous le souhaitez, de les partager
          publiquement avec la communauté SONORA.
        </p>

        <h2>2. Compte utilisateur</h2>
        <p>
          L'accès au service nécessite la création d'un compte (nom d'utilisateur, email, mot de
          passe). Vous êtes responsable de la confidentialité de vos identifiants et de toute
          activité effectuée depuis votre compte. Vous pouvez supprimer votre compte à tout
          moment depuis les paramètres ; cette suppression est définitive et efface votre
          bibliothèque, vos playlists et vos publications.
        </p>

        <h2>3. Fichiers importés et droits d'auteur</h2>
        <p>
          Vous garantissez détenir les droits nécessaires sur les fichiers audio que vous
          importez, ou disposer d'une autorisation les couvrant (fichiers achetés, œuvres libres
          de droits, créations personnelles, etc.). SONORA est un espace de stockage et
          d'écoute <strong>personnelle</strong> : le partage public d'un morceau est réservé aux
          contenus dont le partage est autorisé. Tout contenu importé en violation des droits
          d'auteur engage la seule responsabilité de l'utilisateur.
        </p>

        <h2>4. Partage public et communauté</h2>
        <p>
          Les morceaux, playlists et publications marqués comme publics sont visibles par les
          autres utilisateurs. Vous restez propriétaire de vos contenus ; les rendre publics ne
          transfère aucun droit à SONORA. Les publications et commentaires doivent rester
          respectueux ; tout contenu illégal ou abusif peut être retiré.
        </p>

        <h2>5. Intégration Telegram</h2>
        <p>
          SONORA peut se lier à votre compte Telegram (bots SONORA et Cyber) pour rechercher de
          la musique et recevoir des fichiers. La liaison est facultative et révocable. Les
          fichiers audio reçus via Telegram sont importés dans votre bibliothèque selon les
          mêmes règles de droits que ci-dessus. Les bots Telegram limitent la taille des
          fichiers (environ 20 Mo) ; les fichiers plus volumineux doivent être importés
          directement depuis votre appareil.
        </p>

        <h2>6. Stockage et limites</h2>
        <p>
          Votre bibliothèque est soumise à un quota de stockage affiché dans les paramètres.
          Les fichiers dépassant le quota sont refusés à l'import. SONORA ne garantit pas de
          sauvegarde externe : conservez vos originaux.
        </p>

        <h2>7. Données personnelles</h2>
        <p>
          Les données collectées se limitent à ce qui est nécessaire au fonctionnement du
          service (email, identifiants chiffrés, préférences, métadonnées des fichiers). Aucune
          donnée n'est revendue ni cédée à des tiers. Les pochettes manquantes peuvent être
          recherchées sur des services publics (iTunes, Deezer) à partir du titre et de
          l'artiste du morceau ; aucune donnée personnelle n'est transmise.
        </p>

        <h2>8. Responsabilité et disponibilité</h2>
        <p>
          Le service est fourni « en l'état », sans garantie de disponibilité ininterrompue.
          SONORA ne peut être tenu responsable de la perte de fichiers, de l'inaccessibilité
          temporaire du service ou de l'usage qui en est fait par les utilisateurs.
        </p>

        <h2>9. Évolution des conditions</h2>
        <p>
          Ces conditions peuvent être mises à jour ; la version en vigueur est celle publiée sur
          cette page. L'utilisation continue du service après publication vaut acceptation.
        </p>

        <div className="mt-8 flex gap-3">
          <Link href="/" className="btn btn-ghost btn-sm">Retour à l'accueil</Link>
          <Link href="/register" className="btn btn-accent btn-sm">Créer un compte</Link>
        </div>
      </article>
    </div>
  );
}
