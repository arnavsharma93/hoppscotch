import * as E from "fp-ts/Either"
import { describe, expect, it } from "vitest"

import { hoppPostmanImporter } from "../import-export/import/postman"

const postmanCollectionWithArrayHeader = JSON.stringify({
  info: {
    name: "Array Header Import",
    schema:
      "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  item: [
    {
      name: "Import Array Header",
      request: {
        method: "GET",
        header: [
          {
            key: "Authorization",
            value: ["Basic xxxxx", "Basic xxxxxxxxxxxx="],
          },
          {
            key: "Content-Type",
            value: "application/x-www-form-urlencoded",
          },
        ],
        url: "https://echo.hoppscotch.io/get",
      },
    },
  ],
})

const oauth2Request = (name: string, oauth2: Record<string, string>) => ({
  name,
  request: {
    method: "GET",
    url: "https://example.com/resource",
    auth: {
      type: "oauth2",
      oauth2: Object.entries(oauth2).map(([key, value]) => ({
        key,
        value,
        type: "string",
      })),
    },
  },
})

const postmanCollectionWithOAuth2GrantTypes = JSON.stringify({
  info: {
    name: "OAuth 2.0 Grant Types",
    schema:
      "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
  },
  item: [
    oauth2Request("Client Credentials", {
      grant_type: "client_credentials",
      accessTokenUrl: "https://example.com/token",
      clientId: "client-id",
      clientSecret: "client-secret",
      scope: "read",
      client_authentication: "header",
    }),
    oauth2Request("Password", {
      grant_type: "password_credentials",
      accessTokenUrl: "https://example.com/token",
      clientId: "client-id",
      clientSecret: "client-secret",
      username: "user",
      password: "pass",
    }),
    oauth2Request("Implicit", {
      grant_type: "implicit",
      authUrl: "https://example.com/authorize",
      clientId: "client-id",
    }),
    oauth2Request("Authorization Code With PKCE", {
      grant_type: "authorization_code_with_pkce",
      authUrl: "https://example.com/authorize",
      accessTokenUrl: "https://example.com/token",
      clientId: "client-id",
      challengeAlgorithm: "S256",
    }),
    oauth2Request("Authorization Code", {
      grant_type: "authorization_code",
      authUrl: "https://example.com/authorize",
      accessTokenUrl: "https://example.com/token",
      clientId: "client-id",
    }),
  ],
})

describe("Postman importer", () => {
  it("coerces array header values instead of crashing during import", async () => {
    const result = await hoppPostmanImporter([
      postmanCollectionWithArrayHeader,
    ])()

    expect(E.isRight(result)).toBe(true)

    if (E.isLeft(result)) {
      throw new Error("Expected Postman import to succeed")
    }

    expect(result.right[0].requests[0].headers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          key: "Authorization",
          value: "Basic xxxxx,Basic xxxxxxxxxxxx=",
          active: true,
        }),
        expect.objectContaining({
          key: "Content-Type",
          value: "application/x-www-form-urlencoded",
          active: true,
        }),
      ])
    )
  })

  it("imports the OAuth 2.0 grant type from Postman", async () => {
    const result = await hoppPostmanImporter([
      postmanCollectionWithOAuth2GrantTypes,
    ])()

    if (E.isLeft(result)) {
      throw new Error("Expected Postman import to succeed")
    }

    const [clientCredentials, password, implicit, pkce, authCode] =
      result.right[0].requests.map((request) => request.auth)

    expect(clientCredentials).toMatchObject({
      authType: "oauth-2",
      grantTypeInfo: {
        grantType: "CLIENT_CREDENTIALS",
        authEndpoint: "https://example.com/token",
        clientID: "client-id",
        clientSecret: "client-secret",
        scopes: "read",
        clientAuthentication: "AS_BASIC_AUTH_HEADERS",
      },
    })

    expect(password).toMatchObject({
      authType: "oauth-2",
      grantTypeInfo: {
        grantType: "PASSWORD",
        authEndpoint: "https://example.com/token",
        clientID: "client-id",
        clientSecret: "client-secret",
        username: "user",
        password: "pass",
      },
    })

    expect(implicit).toMatchObject({
      authType: "oauth-2",
      grantTypeInfo: {
        grantType: "IMPLICIT",
        authEndpoint: "https://example.com/authorize",
        clientID: "client-id",
      },
    })

    expect(pkce).toMatchObject({
      authType: "oauth-2",
      grantTypeInfo: {
        grantType: "AUTHORIZATION_CODE",
        authEndpoint: "https://example.com/authorize",
        tokenEndpoint: "https://example.com/token",
        isPKCE: true,
        codeVerifierMethod: "S256",
      },
    })

    expect(authCode).toMatchObject({
      authType: "oauth-2",
      grantTypeInfo: {
        grantType: "AUTHORIZATION_CODE",
        isPKCE: false,
      },
    })
  })
})
