export type UserDto = {
  id: string;
  name: string;
};

export class UserService {
  listUsers(): UserDto[] {
    return [];
  }
}
