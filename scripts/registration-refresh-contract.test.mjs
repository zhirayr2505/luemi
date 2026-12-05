import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const form=readFileSync(new URL("../apps/web/src/registration/v2/RealRegistration.tsx",import.meta.url),"utf8");
const app=readFileSync(new URL("../apps/web/src/App.tsx",import.meta.url),"utf8");

test("registration exposes its progress, optional section and privacy-oriented welcome",()=>{
 assert.match(form,/className="v2-stage-counter"/);
 assert.match(form,/stage.id==="about"&&!fieldConfirmActive[\s\S]{0,380}Заполнить позже/);
 assert.match(form,/stage.id==="photos"&&<p className="v2-photo-status"/);
 assert.match(app,/className="intro-age">18\+<\/span>/);
});
