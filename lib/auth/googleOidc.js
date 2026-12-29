'use strict';

async function createGoogleOidcProvider(config, loadClient) {
  var client = loadClient ? await loadClient() : await import('openid-client');
  var providerConfig = await client.discovery(
    new URL(config.issuer),
    config.clientId,
    config.clientSecret
  );

  if (!providerConfig.serverMetadata().supportsPKCE()) {
    throw new Error('Google OIDC provider does not advertise PKCE support');
  }

  return {
    async begin() {
      var state = client.randomState();
      var nonce = client.randomNonce();
      var codeVerifier = client.randomPKCECodeVerifier();
      var codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier);
      var authorizationUrl = client.buildAuthorizationUrl(providerConfig, {
        response_type: 'code',
        redirect_uri: config.redirectUri,
        scope: config.scopes,
        state: state,
        nonce: nonce,
        code_challenge: codeChallenge,
        code_challenge_method: 'S256'
      });

      return {
        url: authorizationUrl.href,
        state: state,
        nonce: nonce,
        codeVerifier: codeVerifier
      };
    },

    async verifyCallback(callbackUrl, transaction) {
      var tokens = await client.authorizationCodeGrant(
        providerConfig,
        new URL(callbackUrl),
        {
          expectedState: transaction.state,
          expectedNonce: transaction.nonce,
          pkceCodeVerifier: transaction.codeVerifier,
          idTokenExpected: true
        }
      );
      var claims = tokens.claims();
      return claims;
    }
  };
}

exports.createGoogleOidcProvider = createGoogleOidcProvider;
