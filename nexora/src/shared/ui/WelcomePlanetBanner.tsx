import { memo, useCallback, useEffect, useState } from 'react';
import { PlanetAlert } from '../alert/organisms/PlanetAlert';
import {
  LOGIN_WELCOME_DURATION_MS,
  consumeLoginWelcomeAlert,
  type LoginWelcomePayload,
} from '../lib/login-welcome-alert';

export const WelcomePlanetBanner = memo(function WelcomePlanetBanner() {
  const [welcome, setWelcome] = useState<LoginWelcomePayload | null>(() =>
    consumeLoginWelcomeAlert()
  );

  useEffect(() => {
    const handleWelcomeEvent = () => {
      const next = consumeLoginWelcomeAlert();
      if (next) {
        setWelcome(next);
      }
    };
    window.addEventListener('nexora:login-welcome', handleWelcomeEvent);
    return () => {
      window.removeEventListener('nexora:login-welcome', handleWelcomeEvent);
    };
  }, []);

  useEffect(() => {
    if (!welcome) return;
    const timerId = window.setTimeout(() => {
      setWelcome(null);
    }, LOGIN_WELCOME_DURATION_MS);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [welcome]);

  const handleClose = useCallback(() => {
    setWelcome(null);
  }, []);

  if (!welcome) return null;

  const displayUser =
    welcome.userName ||
    welcome.email.split('@')[0]?.replace(/[._-]+/g, ' ') ||
    'Recepcionista';

  return (
    <div className="mb-6">
      <PlanetAlert
        variant="success"
        planet="earth"
        role="status"
        dismissible
        onClose={handleClose}
        title={`Sesión iniciada · Hola, ${displayUser}`}
        message={`Acceso confirmado (${welcome.email}). Ya te encuentras en el inicio de la plataforma.`}
      />
    </div>
  );
});

export default WelcomePlanetBanner;
