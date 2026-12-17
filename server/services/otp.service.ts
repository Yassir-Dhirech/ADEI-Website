import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { Op } from 'sequelize';
import { Otp } from '../models';
const logger = require('../utils/logger');
import { OtpPurpose } from '../models/Otp';
import env from '../config/env';

function getOtpHashSecret(): string {
  if (env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET doit contenir au moins 32 caractères pour hacher les codes OTP.');
  }
  return env.JWT_SECRET;
}

export function hashOtp(code: string): string {
  return crypto.createHmac('sha256', getOtpHashSecret()).update(code.trim()).digest('hex');
}

export async function generateAndSendOtp(
  email: string,
  purpose: OtpPurpose
): Promise<{ success: boolean; message: string; devOtp?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
  const isProduction = process.env.NODE_ENV === 'production';
  if (isProduction && !hasSmtp) {
    throw new Error('Service email indisponible');
  }
  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

  // Supprimer les anciens codes non vérifiés pour cette adresse
  await Otp.destroy({
    where: {
      email: normalizedEmail,
      purpose,
      verified: false
    }
  });

  // Sauvegarder le hash HMAC-SHA256 du code dans Neon PostgreSQL
  const record = await Otp.create({
    email: normalizedEmail,
    purpose,
    code: hashOtp(code),
    expires_at: expiresAt,
    verified: false,
    attempts: 0
  });

  if (hasSmtp) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: Number(process.env.SMTP_PORT) === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: (process.env.SMTP_PASS || '').replace(/\s+/g, '')
        }
      });

      const htmlContent = `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);">
          <!-- En-tête sobre et institutionnel -->
          <div style="background-color: #0b0f19; padding: 30px 24px; text-align: center; border-bottom: 1px solid #1e293b;">
            <p style="margin: 0; font-size: 10px; font-weight: 600; letter-spacing: 2.5px; color: #94a3b8; text-transform: uppercase;">
              École Nationale des Sciences Appliquées de Fès
            </p>
            <h1 style="margin: 8px 0 0; font-size: 19px; font-weight: 700; letter-spacing: 1.5px; color: #ffffff;">
              ADEI ENSA FÈS
            </h1>
            <p style="margin: 4px 0 0; font-size: 12px; color: #64748b;">
              Portail Numérique Officiel
            </p>
          </div>

          <!-- Contenu du message -->
          <div style="padding: 36px 30px; color: #1e293b;">
            <h2 style="margin: 0 0 14px; font-size: 17px; font-weight: 700; color: #0f172a; letter-spacing: -0.2px;">
              ${purpose === 'reset' ? 'Réinitialisation de votre mot de passe' : 'Bienvenue dans la communauté des ingénieurs'}
            </h2>
            <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.65; color: #475569;">
              ${
                purpose === 'reset'
                  ? "Une demande de réinitialisation de mot de passe a été effectuée pour votre compte ADEI ENSA Fès. Veuillez saisir le code de vérification temporaire ci-dessous :"
                  : "Vous y êtes presque. Pour finaliser la création de votre profil sur le portail de l'ADEI et accéder aux ressources académiques, à la vie de club et aux services du campus, veuillez renseigner votre clé d'authentification temporaire :"
              }
            </p>

            <!-- Boîte de code minimaliste & architecturale -->
            <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 22px 20px; text-align: center; margin: 0 0 24px;">
              <div style="font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 2px; color: #64748b; margin-bottom: 8px;">
                Clé de validation temporaire
              </div>
              <span style="font-size: 34px; font-weight: 700; letter-spacing: 12px; color: #0f172a; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; display: inline-block; padding-left: 12px;">
                ${code}
              </span>
            </div>

            <!-- Note de sécurité sobre -->
            <p style="margin: 0 0 10px; font-size: 12px; line-height: 1.6; color: #64748b; text-align: center;">
              Ce code expire dans <strong>5 minutes</strong>. Par mesure de confidentialité, ne le transmettez à personne. Aucun membre de l'ADEI ne vous demandera votre code de confirmation.
            </p>

            <!-- Signature & Pied de page -->
            <div style="margin-top: 32px; padding-top: 24px; border-top: 1px solid #f1f5f9; font-size: 11px; line-height: 1.6; color: #94a3b8; text-align: center;">
              Association des Étudiants Ingénieurs — ENSA de Fès<br/>
              Bâtissons ensemble l'expérience étudiante de demain.<br/>
              Si vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer ce message en toute tranquillité.
            </div>
          </div>
        </div>
      `;

      await transporter.sendMail({
        from: process.env.SMTP_FROM || `"ADEI ENSA Fès" <${process.env.SMTP_USER}>`,
        to: normalizedEmail,
        subject:
          purpose === 'reset'
            ? `${code} — Réinitialisation mot de passe ADEI ENSA Fès`
            : `${code} — Votre code de confirmation ADEI ENSA Fès`,
        html: htmlContent
      });

      return { success: true, message: 'Code de vérification envoyé avec succès !' };
    } catch (err) {
      logger.error("Erreur lors de l'envoi de l'email SMTP", err);
      if (isProduction) {
        await record.destroy();
        throw new Error('Service email indisponible');
      }
      // Fallback gracieux pour ne pas bloquer si le serveur SMTP a un problème réseau
      return {
        success: true,
        message: 'Code généré (vérifiez vos emails ou la console en mode local)',
        devOtp: process.env.NODE_ENV !== 'production' ? code : undefined
      };
    }
  }

  // Mode local / Développement sans identifiants SMTP
  console.log(`\n==================================================`);
  console.log(`[TEST MODE] Code OTP pour ${normalizedEmail} : ${code}`);
  console.log(`==================================================\n`);

  return {
    success: true,
    message: 'Code envoyé ! (Visible en mode test / logs du serveur)',
    devOtp: code
  };
}

export async function verifyOtpCode(email: string, code: string, purpose: OtpPurpose): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedCode = code.trim();

  const record = await Otp.findOne({
    where: {
      email: normalizedEmail,
      purpose,
      verified: false,
      expires_at: { [Op.gt]: new Date() }
    },
    order: [['createdAt', 'DESC']]
  });

  if (!record) {
    return false;
  }

  // Protection contre les attaques par force brute : max 5 tentatives
  if ((record.attempts || 0) >= 5) {
    await record.destroy(); // Bloque et invalide définitivement le code
    return false;
  }

  const expectedHash = hashOtp(trimmedCode);
  const stored = Buffer.from(record.code, 'utf8');
  const expected = Buffer.from(expectedHash, 'utf8');
  const isMatch = stored.length === expected.length && crypto.timingSafeEqual(stored, expected);

  if (!isMatch) {
    await Otp.increment('attempts', {
      where: { id: record.id, verified: false, attempts: { [Op.lt]: 5 }, expires_at: { [Op.gt]: new Date() } }
    });
    return false;
  }

  // Marquer comme vérifié pour éviter les réutilisations de code
  const [updated] = await Otp.update(
    { verified: true },
    { where: { id: record.id, purpose, verified: false, attempts: { [Op.lt]: 5 }, expires_at: { [Op.gt]: new Date() } } }
  );
  return updated === 1;
}

export async function sendAccountApprovalEmail(email: string, username: string): Promise<boolean> {
  const normalizedEmail = email.trim().toLowerCase();
  const hasSmtp = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

  if (!hasSmtp) {
    console.log(`[TEST MODE] Notification d'activation simulée pour ${username} (${normalizedEmail})`);
    return true;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: (process.env.SMTP_PASS || '').replace(/\s+/g, '')
      }
    });

    const loginUrl = process.env.FRONTEND_URL ? `${process.env.FRONTEND_URL}/login` : 'https://adei-ensaf.ma/login';

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);">
        <!-- En-tête officiel -->
        <div style="background-color: #0b0f19; padding: 30px 24px; text-align: center; border-bottom: 1px solid #1e293b;">
          <p style="margin: 0; font-size: 10px; font-weight: 600; letter-spacing: 2.5px; color: #94a3b8; text-transform: uppercase;">
            École Nationale des Sciences Appliquées de Fès
          </p>
          <h1 style="margin: 8px 0 0; font-size: 19px; font-weight: 700; letter-spacing: 1.5px; color: #ffffff;">
            ADEI ENSA FÈS
          </h1>
          <p style="margin: 4px 0 0; font-size: 12px; color: #64748b;">
            Portail Numérique Officiel
          </p>
        </div>

        <!-- Corps du message -->
        <div style="padding: 36px 30px; color: #1e293b;">
          <h2 style="margin: 0 0 14px; font-size: 17px; font-weight: 700; color: #0f172a; letter-spacing: -0.2px;">
            Votre compte a été validé
          </h2>
          <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.65; color: #475569;">
            Bonjour <strong>${username}</strong>,
          </p>
          <p style="margin: 0 0 24px; font-size: 14px; line-height: 1.65; color: #475569;">
            Nous avons le plaisir de vous informer que votre demande d'inscription sur la plateforme de l'ADEI a été approuvée par le bureau exécutif. Votre accès est désormais pleinement actif.
          </p>

          <div style="text-align: center; margin: 32px 0;">
            <a href="${loginUrl}" style="display: inline-block; background-color: #0f172a; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; padding: 14px 28px; border-radius: 10px; letter-spacing: 0.3px;">
              Accéder à mon compte
            </a>
          </div>

          <p style="margin: 0; font-size: 12px; line-height: 1.6; color: #94a3b8;">
            Vous pouvez à tout moment consulter vos cours, participer aux activités des clubs et échanger avec la communauté de l'école.
          </p>
        </div>

        <!-- Pied de page -->
        <div style="background-color: #f8fafc; padding: 20px 24px; text-align: center; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; line-height: 1.5;">
          <p style="margin: 0;">Association des Étudiants Ingénieurs — ENSA de Fès</p>
          <p style="margin: 4px 0 0;">Ceci est un message officiel automatique, merci de ne pas y répondre directement.</p>
        </div>
      </div>
    `;

    await transporter.sendMail({
      from: `"ADEI ENSA Fès" <${process.env.SMTP_USER}>`,
      to: normalizedEmail,
      subject: "Activation de votre compte ADEI ENSA Fès",
      html: htmlContent
    });

    return true;
  } catch (err) {
    logger.error("Erreur lors de l'envoi de l'email d'approbation", err);
    return false;
  }
}
