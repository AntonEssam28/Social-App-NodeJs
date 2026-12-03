import { getMessaging,Message } from 'firebase-admin/messaging';
import { INotificationProvider } from "./notification.interface";
import { App, applicationDefault, initializeApp, cert, ServiceAccount } from 'firebase-admin/app';
import { injectable } from "tsyringe";


@injectable()
export class firebaseProvider implements INotificationProvider{
    private readonly client:App;

    constructor(config?:string | ServiceAccount){
        this.client = initializeApp({
            credential:config === undefined ? applicationDefault() : cert(config),
        })
    }

    async send(to:string , title:string , body:string):Promise<void>{
        const message:Message= {
            token:to,
            notification:{
                title,
                body,
            },
        }
        await getMessaging(this.client).send(message)
    }
}