import { firebaseProvider } from '../../pkg/notification/firebase';
import { MailjetProvider } from "../../pkg/notification/mailjet";
import { NodeMailerProvider } from "../../pkg/notification/nodemailer";
import {env} from "../config/env";
import fs from 'node:fs';

export const mailjetProvider = new MailjetProvider({
    apiKey:env.mailjet.apiKey,
    apiSecret:env.mailjet.apiSecret,
    fromEmail:env.mailjet.fromEmail,
    fromName:env.mailjet.fromName,
});


export const nodeMailerProvider = new NodeMailerProvider(env.nodemailer)
const firebaseConfig = JSON.parse(fs.readFileSync('src/lib/config/social-app-f61cc-firebase-adminsdk-fbsvc-473d5db537.json',{encoding:'utf-8'}))
export const fireBaseProvider = new firebaseProvider(firebaseConfig);