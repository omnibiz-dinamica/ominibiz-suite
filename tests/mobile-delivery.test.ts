import { describe, expect, test } from "bun:test";

import { deliveryPhotoRoom, isDeliveryPhotoPath } from "../src/lib/mobile-delivery";
import { DELIVERY_MAX_PHOTOS, deliveryPath } from "../src/lib/tasks/delivery-report";

const company = "7b79e6a5-5b78-4a34-ae0a-b5808c724e6c";
const task = "3c68836c-411a-4d15-8da1-f5ec8a000c98";
const otherTask = "67765197-a82d-4d97-a442-4a26f7ff38e6";

describe("fotos do relatório de entrega enviadas pela app móvel", () => {
  test("aceita a foto gerada para a própria tarefa e lado", () => {
    expect(isDeliveryPhotoPath(deliveryPath(company, task, "antes", "jpg"), company, task, "antes")).toBe(true);
    expect(isDeliveryPhotoPath(deliveryPath(company, task, "depois", "jpg"), company, task, "depois")).toBe(true);
  });

  test("recusa foto de outra tarefa, do outro lado ou com outro nome", () => {
    const path = deliveryPath(company, task, "antes", "jpg");
    expect(isDeliveryPhotoPath(path, company, otherTask, "antes")).toBe(false);
    expect(isDeliveryPhotoPath(path, company, task, "depois")).toBe(false);
    expect(isDeliveryPhotoPath(`${company}/${task}/assinatura-x.png`, company, task, "antes")).toBe(false);
    expect(isDeliveryPhotoPath(`${company}/${task}/../${otherTask}/antes-a.jpg`, company, task, "antes")).toBe(false);
  });

  test("o limite é de 20 fotos por lado", () => {
    expect(DELIVERY_MAX_PHOTOS).toBe(20);
    expect(deliveryPhotoRoom(19, DELIVERY_MAX_PHOTOS)).toBe(1);
    expect(deliveryPhotoRoom(20, DELIVERY_MAX_PHOTOS)).toBe(0);
    expect(deliveryPhotoRoom(25, DELIVERY_MAX_PHOTOS)).toBe(0);
  });
});
