import {AppError} from "../../lib/error/error";

export const userNotExist = new AppError ('User not Exists.',404)
export const userAlreadyExist = new AppError ('User Already Exists.',409)
export const userAlreadyVerified = new AppError ('User Already Verified.',400)
export const userNotVerified = new AppError ('User Not Verified.',403)
export const cannotFollowSelf = new AppError ('You cannot follow your own account.',400)
export const alreadyFollowing = new AppError ('You already follow this user.',409)
export const followRequestNotFound = new AppError ('Follow request not found.',404)
export const cannotSendFriendRequestToSelf = new AppError ('You cannot send a friend request to your own account.',400)
export const alreadyFriends = new AppError ('You are already friends with this user.',409)
export const friendRequestAlreadySent = new AppError ('Friend request already sent.',409)
export const incomingFriendRequestExists = new AppError ('This user has already sent you a friend request.',409)
export const friendRequestNotFound = new AppError ('Friend request not found.',404)
export const friendshipNotFound = new AppError ('You are not friends with this user.',404)
export const cannotUnfriendSelf = new AppError ('You cannot unfriend your own account.',400)
export const cannotBlockSelf = new AppError ('You cannot block or unblock your own account.',400)
export const userBlockedError = new AppError ('Action is not allowed because one of the users has blocked the other.',403)
export const blacklistEntryNotFound = new AppError ('User is not in your blacklist.',404)

// class User{
//     userName;
//     email;
//     password;
    
//     constructor(userName,email,password){
//         this.userName=userName;
//         this.email=email;
//         this.password=password;
//     }
// }

// const user = new User('Anton Essam','a@y.com','12345')

// class Customer extends User {  //3mlna inhertance en el customer ya5od bardo el hagat ely gowa elk user
//     phone;
//     age;
//     address;
//     isVerified;
//     isDeleted;

//     constructor(userName,email,password,phone,age,address){
//         super(userName,email,password);
//         this.phone=phone;
//         this.age=age;
//         this.address=address;
//         this.isVerified=false;
//         this.isDeleted=false
//     }
// }

// const customer =  new Customer ('New Anton Essam','a@y.com','12345','01273236667',25,'E;nozha')
