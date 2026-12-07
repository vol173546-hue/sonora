import { TelegramFlow } from '@/components/telegram/flow';

export default function TelegramPage() {
  return (
    <div className="max-w-2xl anim-fade-up">
      <h1 className="font-display font-extrabold text-2xl">Telegram</h1>
      <p className="text-sm text-muted mt-1 mb-6">
        Transférez vos fichiers audio au bot SONORA pour les ajouter à votre bibliothèque en un message.
      </p>
      <TelegramFlow />
    </div>
  );
}
