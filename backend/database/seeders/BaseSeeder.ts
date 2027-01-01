export abstract class BaseSeeder {
  abstract name(): string;

  abstract run(): Promise<void>;
}
