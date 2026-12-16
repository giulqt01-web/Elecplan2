const {test}=require('node:test');const assert=require('node:assert/strict');const {lienPaiement,verifierAcceptation,verifierPeppol}=require('../lib/portail.ts');
test('lien prestataire',()=>{assert.ok(lienPaiement('https://buy.stripe.com/test'));assert.equal(lienPaiement('https://buy.stripe.com.evil.example/test'),null);assert.equal(lienPaiement('http://buy.stripe.com/test'),null)});
test('acceptation simulée',()=>{assert.equal(verifierAcceptation('Jean',true),true);assert.equal(verifierAcceptation('Jean',false),false);assert.equal(verifierAcceptation(' ',true),false)});
test('clé BCE',()=>{assert.equal(verifierPeppol('0123.456.749'),true);assert.equal(verifierPeppol('0123.456.748'),false)});
