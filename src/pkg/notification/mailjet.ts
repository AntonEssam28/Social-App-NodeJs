import Mailjet from 'node-mailjet';
import {  INotificationProvider } from './notification.interface';
import { injectable } from "tsyringe";

interface IMailConfig{
    apiKey:string;
    apiSecret:string;
    fromEmail:string;
    fromName:string
}

@injectable()
export class MailjetProvider implements INotificationProvider{
    private client:Mailjet | undefined;
    private readonly fromEmail:string;
    private readonly fromName:string;
    constructor(private readonly config:IMailConfig){
        this.fromEmail = config.fromEmail;
        this.fromName = config.fromName;
    }

    async send(to:string, title:string, body:string) {
        if (!this.config.apiKey || !this.config.apiSecret) {
            throw new Error('Mailjet credentials are not configured');
        }
        this.client ??= new Mailjet({
            apiKey: this.config.apiKey,
            apiSecret: this.config.apiSecret,
        });
        await this.client.post('send', { version: 'v3.1' }).request({
            Messages: [
                {
                    From: {
                        Email: this.fromEmail,
                        Name: this.fromName,
                    },
                    To: [{ Email: to }],
                    Subject: title,
                    HTMLPart: body,
                },
            ],
        });
}
}

