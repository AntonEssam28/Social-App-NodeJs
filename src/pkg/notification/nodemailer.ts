import {createTransport, Transport, Transporter} from 'nodemailer'
import { INotificationProvider } from './notification.interface';
import { injectable } from "tsyringe";

interface INodeMailerConfig{
    host:string,
    port:number,
    user:string,
    pass:string,
    fromEmail:string,
}

@injectable()
export class NodeMailerProvider implements INotificationProvider{
    private client:Transporter;
    private readonly fromEmail:string;

    constructor(config:any){
        this.client = createTransport({
            host:config.host,
            port:config.port,
            secure:false,
            auth:{
                user:config.user,
                pass:config.password
            }
        });
        this.fromEmail = config.fromEmail;

    }

    async send(to:string, title:string, body:string) {
        await this.client.sendMail({
            from:this.fromEmail,
            to:to,
            subject:title,
            html:body
        });
}
}

