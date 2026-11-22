import { ICloudProvider, PresignedUploadFile } from "./cloud.interface";
import {DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client} from '@aws-sdk/client-s3'
import {getSignedUrl} from '@aws-sdk/s3-request-presigner'
import { toSeconds } from "../utils/time";
import { injectable } from "tsyringe";

interface S3Config{
    region:string,
    accessKey?:string,
    secretAccessKey?:string,
    bucketName:string,
}

//practice encapsulation

@injectable()
export class S3CloudProvider implements ICloudProvider {
    private client:S3Client;
    private readonly bucketName:string;

    constructor(config:S3Config){
        const hasAccessKey = Boolean(config.accessKey);
        const hasSecretAccessKey = Boolean(config.secretAccessKey);
        if(hasAccessKey !== hasSecretAccessKey) {
            console.warn("Incomplete S3 credentials; using the AWS SDK default credential chain.");
        }
        const credentials = config.accessKey && config.secretAccessKey
            ? {
                accessKeyId:config.accessKey,
                secretAccessKey:config.secretAccessKey
            }
            : undefined;
        this.client = new S3Client({
            region:config.region,
            ...(credentials ? {credentials} : {})
        })
        this.bucketName=config.bucketName
    }



    public async deleteFile(key: string): Promise<void> {
        const command = new  DeleteObjectCommand({
            Bucket:this.bucketName,
            Key:key
        })
        await this.client.send(command)
    }

    public getFile(key: string): Promise<Buffer> {
        // const command =  new GetObjectCommand({
        //     Bucket:this.bucketName,
        //     Key:key,
        // })
        // this.client.send(command);
        return Promise.resolve(new Buffer('88'))
    }


    public async uploadFile(file: Express.Multer.File, path: string): Promise<string> {
        const key = `${path}/${new Date().toISOString()}${file.originalname}`;
        const command = new PutObjectCommand({
            Bucket:this.bucketName,
            Body:file.buffer,
            ContentType:file.mimetype,
            Key:key,
        })
        await this.client.send(command);
        return key;
    }

    public async generatePresignedUrl(file: PresignedUploadFile, path: string): Promise<string> {
        const command = new PutObjectCommand({
            Bucket:this.bucketName,
            Key:`${path}/${file.originalname}`,
            ContentType:file.mimetype
        })
        return getSignedUrl(this.client,command,{expiresIn:toSeconds(1,'minutes')});
    }
}